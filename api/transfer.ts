import {
  Address,
  Asset,
  Keypair,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk'
import { Api as RpcApi, Server as RpcServer, assembleTransaction } from '@stellar/stellar-sdk/rpc'
import { SmartAccountKit } from 'smart-account-kit'

const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'
const ACCOUNT_WASM_HASH =
  'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1'
const WEBAUTHN_VERIFIER_ADDRESS = 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F'
const MAX_BODY_BYTES = 64 * 1024
const MAX_RESOURCE_FEE_STROOPS = 50_000_000n
const LOCAL_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])

export const config = { runtime: 'edge' }

export interface TransferPayload {
  func: xdr.HostFunction
  auth: xdr.SorobanAuthorizationEntry[]
}

class RequestError extends Error {
  readonly statusCode: number

  constructor(
    message: string,
    statusCode: number,
  ) {
    super(message)
    this.statusCode = statusCode
  }
}

export function createTransferPayerKit(deployerSecret: string): SmartAccountKit {
  return new SmartAccountKit({
    rpcUrl: TESTNET_RPC_URL,
    networkPassphrase: Networks.TESTNET,
    accountWasmHash: ACCOUNT_WASM_HASH,
    webauthnVerifierAddress: WEBAUTHN_VERIFIER_ADDRESS,
    deployerSecret,
  })
}

function logTransferRpcFailure(step: string, error: unknown): void {
  console.error(`FamPay Testnet transfer failed while ${step}.`, {
    name: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error ? error.message : String(error),
  })
}

export async function loadTransferPayerAccount(
  rpc: Pick<RpcServer, 'getAccount'>,
  publicKey: string,
) {
  try {
    return await rpc.getAccount(publicKey)
  } catch (error) {
    logTransferRpcFailure('loading the fee-payer account', error)
    throw new RequestError(
      `The configured fee-payer account ${publicKey} could not be loaded from Stellar Testnet. Ensure this exact public address is funded on Testnet, then try again.`,
      503,
    )
  }
}

function corsHeaders(allowedOrigin?: string): Headers {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  })
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin)
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Client-Name, X-Client-Version')
    headers.set('Access-Control-Max-Age', '600')
    headers.set('Vary', 'Origin')
  }
  return headers
}

function jsonResponse(
  body: unknown,
  statusCode: number,
  allowedOrigin?: string,
): Response {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: corsHeaders(allowedOrigin),
  })
}

function getAllowedOrigin(request: Request): string | undefined {
  const origin = request.headers.get('origin')
  if (!origin) return undefined
  const requestOrigin = new URL(request.url).origin
  return origin === requestOrigin || LOCAL_ORIGINS.has(origin) ? origin : undefined
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index])
}

async function readJson(request: Request): Promise<unknown> {
  const declaredLength = request.headers.get('content-length')
  if (declaredLength && Number(declaredLength) > MAX_BODY_BYTES) {
    throw new RequestError('The transfer request is too large.', 413)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    throw new RequestError('The transfer request is too large.', 413)
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new RequestError('Expected a valid JSON transfer request.', 400)
  }
}

function parsePayload(value: unknown): TransferPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new RequestError('Expected a transfer function and authorization.', 400)
  }
  const record = value as Record<string, unknown>
  if (
    Object.keys(record).length !== 2 ||
    typeof record.func !== 'string' ||
    !Array.isArray(record.auth) ||
    record.auth.length !== 1 ||
    typeof record.auth[0] !== 'string'
  ) {
    throw new RequestError('Only one signed smart-account transfer is accepted.', 400)
  }

  try {
    return {
      func: xdr.HostFunction.fromXdr(record.func, 'base64'),
      auth: [xdr.SorobanAuthorizationEntry.fromXdr(record.auth[0], 'base64')],
    }
  } catch {
    throw new RequestError('The transfer request contains invalid Stellar XDR.', 400)
  }
}

export function validateTransferPayload(payload: TransferPayload): void {
  if (payload.func.type !== 'hostFunctionTypeInvokeContract') {
    throw new RequestError('Only native XLM transfers are supported.', 400)
  }

  const invoke = payload.func.invokeContract
  const nativeTokenAddress = Asset.native().contractId(Networks.TESTNET)
  if (
    Address.fromScAddress(invoke.contractAddress).toString() !== nativeTokenAddress ||
    invoke.functionName.toString() !== 'transfer' ||
    invoke.args.length !== 3
  ) {
    throw new RequestError('Only native XLM transfers are supported.', 400)
  }

  const [sourceValue, recipientValue, amountValue] = invoke.args
  if (
    sourceValue.type !== 'scvAddress' ||
    recipientValue.type !== 'scvAddress' ||
    amountValue.type !== 'scvI128'
  ) {
    throw new RequestError('The transfer arguments are invalid.', 400)
  }

  const sourceAddress = Address.fromScVal(sourceValue).toString()
  const recipientAddress = Address.fromScVal(recipientValue).toString()
  const amount = scValToNative(amountValue)
  if (!StrKey.isValidContract(sourceAddress)) {
    throw new RequestError('The transfer source must be a FamPay smart account.', 400)
  }
  if (
    !StrKey.isValidEd25519PublicKey(recipientAddress) &&
    !StrKey.isValidContract(recipientAddress)
  ) {
    throw new RequestError('The recipient must be a Stellar account or smart account.', 400)
  }
  if (recipientAddress === sourceAddress) {
    throw new RequestError('You cannot transfer XLM to the sending account.', 400)
  }
  if (typeof amount !== 'bigint' || amount <= 0n) {
    throw new RequestError('The transfer amount must be greater than zero.', 400)
  }

  const authorization = payload.auth[0]
  if (!authorization) {
    throw new RequestError('A smart-account authorization is required.', 400)
  }
  const credentials = authorization.credentials
  const authorizedFunction = authorization.rootInvocation.function
  const addressCredentials = credentials.type === 'sorobanCredentialsAddress'
    ? credentials.address
    : credentials.type === 'sorobanCredentialsAddressV2'
      ? credentials.addressV2
      : undefined
  if (
    !addressCredentials ||
    Address.fromScAddress(addressCredentials.address).toString() !== sourceAddress ||
    authorizedFunction.type !== 'sorobanAuthorizedFunctionTypeContractFn' ||
    !sameBytes(authorizedFunction.contractFn.toXdr(), invoke.toXdr()) ||
    authorization.rootInvocation.subInvocations.length !== 0
  ) {
    throw new RequestError('The authorization does not match this smart-account transfer.', 403)
  }
}

function requireDeployerSecret(): string {
  const secret = process.env.DEPLOYER_SECRET?.trim()
  if (!secret || secret === 'REPLACE_WITH_FUNDED_TESTNET_SECRET') {
    throw new RequestError(
      'The Testnet transfer fee payer is not configured. Set DEPLOYER_SECRET on the server.',
      503,
    )
  }

  try {
    Keypair.fromSecret(secret)
  } catch {
    throw new RequestError('DEPLOYER_SECRET must be a valid Stellar Testnet secret key.', 503)
  }
  return secret
}

async function submitTransfer(payload: TransferPayload): Promise<{ hash: string; status: string }> {
  const deployerSecret = requireDeployerSecret()
  const payerKit = createTransferPayerKit(deployerSecret)
  const deployerKeypair = Keypair.fromSecret(deployerSecret)
  const rpc = new RpcServer(TESTNET_RPC_URL)
  const sourceAccount = await loadTransferPayerAccount(rpc, payerKit.deployerPublicKey)
  const transaction = new TransactionBuilder(sourceAccount, {
    fee: '100',
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.invokeHostFunction({ func: payload.func, auth: payload.auth }))
    .setTimeout(30)
    .build()

  let simulation: Awaited<ReturnType<typeof rpc.simulateTransaction>>
  try {
    simulation = await rpc.simulateTransaction(transaction)
  } catch (error) {
    logTransferRpcFailure('simulating the transfer', error)
    throw new RequestError(
      'Stellar Testnet could not simulate this transfer. Check your connection and try again.',
      503,
    )
  }
  if (!RpcApi.isSimulationSuccess(simulation)) {
    throw new RequestError('The transfer did not pass Stellar Testnet simulation.', 422)
  }
  if (BigInt(simulation.minResourceFee) > MAX_RESOURCE_FEE_STROOPS) {
    throw new RequestError('The estimated Testnet transfer fee exceeds the safety limit.', 422)
  }

  let preparedTransaction
  try {
    preparedTransaction = assembleTransaction(transaction, simulation).build()
  } catch (error) {
    logTransferRpcFailure('preparing the transfer transaction', error)
    throw new RequestError(
      'The transfer could not be prepared for Stellar Testnet. Try again, and contact support if it persists.',
      503,
    )
  }
  preparedTransaction.sign(deployerKeypair)
  let submitted: Awaited<ReturnType<typeof rpc.sendTransaction>>
  try {
    submitted = await rpc.sendTransaction(preparedTransaction)
  } catch (error) {
    logTransferRpcFailure('submitting the transfer', error)
    throw new RequestError(
      'Stellar Testnet could not accept the transfer. Check the fee-payer balance and try again.',
      503,
    )
  }
  if (submitted.status === 'ERROR') {
    throw new RequestError('Stellar RPC rejected the Testnet transfer.', 422)
  }
  if (submitted.status === 'TRY_AGAIN_LATER') {
    throw new RequestError('Stellar Testnet is busy. Try the transfer again shortly.', 503)
  }
  return { hash: submitted.hash, status: submitted.status }
}

export async function handleTransferRequest(request: Request): Promise<Response> {
  const allowedOrigin = getAllowedOrigin(request)
  if (request.method === 'OPTIONS') {
    return allowedOrigin
      ? new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) })
      : jsonResponse({ success: false, error: 'Origin not allowed.' }, 403)
  }
  if (request.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed.' }, 405, allowedOrigin)
  }
  if (!allowedOrigin) {
    return jsonResponse({ success: false, error: 'Origin not allowed.' }, 403)
  }

  try {
    const payload = parsePayload(await readJson(request))
    validateTransferPayload(payload)
    const result = await submitTransfer(payload)
    return jsonResponse({ success: true, data: result }, 200, allowedOrigin)
  } catch (error) {
    if (error instanceof RequestError) {
      return jsonResponse({ success: false, error: error.message }, error.statusCode, allowedOrigin)
    }
    console.error('Unable to submit a FamPay Testnet transfer.', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : String(error),
    })
    return jsonResponse(
      { success: false, error: 'The Testnet transfer could not be submitted.' },
      500,
      allowedOrigin,
    )
  }
}

export default handleTransferRequest
