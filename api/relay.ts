// The package root also loads its server plugin and its incompatible CommonJS Stellar SDK entry.
import {
  ChannelsClient,
  PluginExecutionError,
  PluginTransportError,
} from '@openzeppelin/relayer-plugin-channels/dist/client/index.js'
import {
  Address,
  Networks,
  Operation,
  TransactionBuilder,
  hash,
  xdr,
} from '@stellar/stellar-sdk'
import { Api as RpcApi, Server as RpcServer } from '@stellar/stellar-sdk/rpc'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const CHANNELS_TESTNET_URL = 'https://channels.openzeppelin.com/testnet'
const NETWORK_PASSPHRASE = Networks.TESTNET
const SHARED_DEPLOYER_ADDRESS = 'GAAH4OT36RRCCAGKARGPN2HLHT2NOBVFHO4GUHA6CF7UKQ4MMV24WQ4N'
const ACCOUNT_WASM_HASH =
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1'
const WEBAUTHN_VERIFIER_ADDRESS = 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F'
const MAX_BODY_BYTES = 64 * 1024
const MAX_RESOURCE_FEE_STROOPS = 50_000_000n

const LOCAL_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])

class RequestError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.statusCode = statusCode
  }
}

interface RelayPayload {
  func: xdr.HostFunction
  auth: xdr.SorobanAuthorizationEntry[]
  funcXdr: string
  authXdr: string[]
}

function corsHeaders(allowedOrigin?: string): Headers {
  const headers = new Headers()
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin)
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type')
    headers.set('Access-Control-Max-Age', '600')
    headers.set('Vary', 'Origin')
  }

  return headers
}

function response(
  body: unknown,
  statusCode: number,
  allowedOrigin?: string,
): Response {
  const headers = corsHeaders(allowedOrigin)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(body), { status: statusCode, headers })
}

function getAllowedOrigin(request: Request): string | undefined {
  const origin = request.headers.get('origin')
  if (!origin) return undefined

  const requestOrigin = new URL(request.url).origin
  return origin === requestOrigin || LOCAL_ORIGINS.has(origin) ? origin : undefined
}

function parsePayload(body: unknown): RelayPayload {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new RequestError('Expected a JSON object containing func and auth.', 400)
  }

  const record = body as Record<string, unknown>
  if (
    Object.keys(record).length !== 2 ||
    typeof record.func !== 'string' ||
    !Array.isArray(record.auth) ||
    record.auth.length !== 1 ||
    typeof record.auth[0] !== 'string'
  ) {
    throw new RequestError('Only one wallet deployment authorization is accepted.', 400)
  }

  const funcXdr = record.func
  const authXdr = record.auth as string[]
  if (funcXdr.length > MAX_BODY_BYTES || authXdr[0].length > MAX_BODY_BYTES) {
    throw new RequestError('The relay payload is too large.', 413)
  }

  try {
    return {
      func: xdr.HostFunction.fromXdr(funcXdr, 'base64'),
      auth: [xdr.SorobanAuthorizationEntry.fromXdr(authXdr[0], 'base64')],
      funcXdr,
      authXdr,
    }
  } catch {
    throw new RequestError('The relay payload contains invalid Stellar XDR.', 400)
  }
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index])
}

function requireWalletDeployment(payload: RelayPayload): void {
  const { func, auth } = payload
  if (func.type !== 'hostFunctionTypeCreateContractV2') {
    throw new RequestError('This endpoint only accepts FamPay smart-account deployments.', 400)
  }

  const create = func.createContractV2
  const executable = create.executable
  if (
    executable.type !== 'contractExecutableWasm' ||
    xdr.encodeBytes(executable.wasmHash.toBytes(), 'hex') !== ACCOUNT_WASM_HASH
  ) {
    throw new RequestError('The deployment does not use the approved testnet account contract.', 400)
  }

  const preimage = create.contractIdPreimage
  if (preimage.type !== 'contractIdPreimageFromAddress') {
    throw new RequestError('The deployment uses an unsupported contract address source.', 400)
  }
  if (preimage.fromAddress.address.type !== 'scAddressTypeAccount') {
    throw new RequestError('The deployment source must be the approved account address.', 400)
  }

  const sourceAddress = Address.fromScAddress(preimage.fromAddress.address).toString()
  if (
    sourceAddress !== SHARED_DEPLOYER_ADDRESS ||
    create.constructorArgs.length !== 2
  ) {
    throw new RequestError('The deployment does not match the approved wallet setup.', 400)
  }

  const signerList = create.constructorArgs[0]
  const policies = create.constructorArgs[1]
  if (signerList.type !== 'scvVec' || policies.type !== 'scvMap') {
    throw new RequestError('The wallet constructor arguments are invalid.', 400)
  }

  const signers = signerList.vec ?? []
  if (signers.length !== 1 || (policies.map ?? []).length !== 0) {
    throw new RequestError('Only a single-passkey wallet without constructor policies is accepted.', 400)
  }

  const signer = signers[0]
  if (signer.type !== 'scvVec') {
    throw new RequestError('The wallet passkey signer is invalid.', 400)
  }
  const signerFields = signer.vec ?? []
  if (
    signerFields.length !== 3 ||
    signerFields[0].type !== 'scvSymbol' ||
    signerFields[0].sym.toString() !== 'External' ||
    signerFields[1].type !== 'scvAddress' ||
    signerFields[1].address.type !== 'scAddressTypeContract' ||
    Address.fromScAddress(signerFields[1].address).toString() !== WEBAUTHN_VERIFIER_ADDRESS ||
    signerFields[2].type !== 'scvBytes'
  ) {
    throw new RequestError('The wallet must use the approved WebAuthn passkey verifier.', 400)
  }

  const signerKey = signerFields[2].bytes.toBytes()
  const credentialId = signerKey.slice(65)
  if (
    signerKey.length <= 65 ||
    signerKey[0] !== 0x04 ||
    !sameBytes(preimage.fromAddress.salt.toBytes(), hash(credentialId))
  ) {
    throw new RequestError('The wallet address is not derived from its passkey credential.', 400)
  }

  const authorization = auth[0]
  const credentials = authorization.credentials
  const authorizedFunction = authorization.rootInvocation.function
  if (credentials.type !== 'sorobanCredentialsAddress') {
    throw new RequestError('The deployment authorization is not valid for this wallet.', 400)
  }
  if (credentials.address.address.type !== 'scAddressTypeAccount') {
    throw new RequestError('The deployment authorization must use the approved account signer.', 400)
  }
  if (
    Address.fromScAddress(credentials.address.address).toString() !== SHARED_DEPLOYER_ADDRESS ||
    authorizedFunction.type !== 'sorobanAuthorizedFunctionTypeCreateContractV2HostFn' ||
    !sameBytes(
      authorizedFunction.createContractV2HostFn.toXdr(),
      func.toXdr(),
    ) ||
    authorization.rootInvocation.subInvocations.length !== 0
  ) {
    throw new RequestError('The deployment authorization is not valid for this wallet.', 400)
  }
}

async function validateSimulation(payload: RelayPayload): Promise<void> {
  const server = new RpcServer(TESTNET_RPC_URL)
  const sourceAccount = await server.getAccount(SHARED_DEPLOYER_ADDRESS)
  const transaction = new TransactionBuilder(
    sourceAccount,
    {
      fee: '100',
      networkPassphrase: NETWORK_PASSPHRASE,
    },
  )
    .addOperation(Operation.invokeHostFunction({ func: payload.func, auth: payload.auth }))
    .setTimeout(30)
    .build()

  const simulation = await server.simulateTransaction(transaction)
  if (!RpcApi.isSimulationSuccess(simulation)) {
    throw new RequestError('The wallet deployment did not pass Stellar Testnet simulation.', 422)
  }

  if (BigInt(simulation.minResourceFee) > MAX_RESOURCE_FEE_STROOPS) {
    throw new RequestError('The estimated deployment fee is above FamPay’s testnet safety limit.', 422)
  }
}

async function readJson(request: Request): Promise<unknown> {
  const declaredLength = request.headers.get('content-length')
  if (declaredLength && Number(declaredLength) > MAX_BODY_BYTES) {
    throw new RequestError('The relay payload is too large.', 413)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    throw new RequestError('The relay payload is too large.', 413)
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new RequestError('Expected a valid JSON request body.', 400)
  }
}

export async function handleRelayRequest(request: Request): Promise<Response> {
  const allowedOrigin = getAllowedOrigin(request)
  if (request.method === 'OPTIONS') {
    return allowedOrigin
      ? new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) })
      : response({ success: false, error: 'Origin not allowed.' }, 403)
  }

  if (request.method !== 'POST') {
    return response({ success: false, error: 'Method not allowed.' }, 405, allowedOrigin)
  }
  if (!allowedOrigin) {
    return response({ success: false, error: 'Origin not allowed.' }, 403)
  }

  try {
    const payload = parsePayload(await readJson(request))
    requireWalletDeployment(payload)

    const apiKey = process.env.CHANNELS_API_KEY
    if (!apiKey?.trim()) {
      throw new RequestError('The testnet relay is not configured. Set CHANNELS_API_KEY in Vercel.', 503)
    }

    await validateSimulation(payload)
    const client = new ChannelsClient({
      baseUrl: CHANNELS_TESTNET_URL,
      apiKey,
    })
    const result = await client.submitSorobanTransaction({
      func: payload.funcXdr,
      auth: payload.authXdr,
    })

    return response({
      success: true,
      data: {
        transactionId: result.transactionId,
        hash: result.hash,
        status: result.status,
      },
    }, 200, allowedOrigin)
  } catch (error) {
    if (error instanceof RequestError) {
      return response({ success: false, error: error.message }, error.statusCode, allowedOrigin)
    }
    if (error instanceof PluginExecutionError) {
      return response({ success: false, error: error.message }, 400, allowedOrigin)
    }
    if (error instanceof PluginTransportError) {
      return response(
        { success: false, error: 'The OpenZeppelin testnet relay is temporarily unavailable.' },
        502,
        allowedOrigin,
      )
    }

    console.error('Unexpected error while processing a FamPay testnet deployment.', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : String(error),
    })
    return response({ success: false, error: 'The testnet deployment could not be submitted.' }, 500, allowedOrigin)
  }
}

export default { fetch: handleRelayRequest }
