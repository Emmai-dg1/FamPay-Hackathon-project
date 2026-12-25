import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  Address,
  Asset,
  Keypair,
  Networks,
  nativeToScVal,
  xdr,
} from '@stellar/stellar-sdk'
import {
  createTransferPayerKit,
  handleTransferRequest,
  loadTransferPayerAccount,
  validateTransferPayload,
  type TransferPayload,
} from './transfer.ts'
import { deriveEd25519SmartAccountAddress } from '../src/lib/ed25519Account.ts'

const transferUrl = 'https://fam-pay-hackathon-project.vercel.app/api/transfer'

function createTransferPayload(
  tokenContract = Asset.native().contractId(Networks.TESTNET),
): TransferPayload {
  const secretKey = Keypair.random().secret()
  const sourceAddress = deriveEd25519SmartAccountAddress(secretKey)
  const recipientAddress = Keypair.random().publicKey()
  const invoke = new xdr.InvokeContractArgs({
    contractAddress: Address.fromString(tokenContract).toScAddress(),
    functionName: 'transfer',
    args: [
      Address.fromString(sourceAddress).toScVal(),
      Address.fromString(recipientAddress).toScVal(),
      nativeToScVal(1n, { type: 'i128' }),
    ],
  })
  const authorization = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: Address.fromString(sourceAddress).toScAddress(),
        nonce: 1n,
        signatureExpirationLedger: 100,
        signature: xdr.ScVal.scvVoid(),
      }),
    ),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(invoke),
      subInvocations: [],
    }),
  })

  return {
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(invoke),
    auth: [authorization],
  }
}

test('configures the transfer payer kit with the supplied dedicated key', () => {
  const deployerSecret = Keypair.random().secret()
  const kit = createTransferPayerKit(deployerSecret)

  assert.equal(kit.deployerPublicKey, Keypair.fromSecret(deployerSecret).publicKey())
})

test('explains when the configured fee-payer account cannot be loaded', async () => {
  const publicKey = Keypair.random().publicKey()
  await assert.rejects(
    loadTransferPayerAccount(
      { getAccount: async () => { throw new Error('Account not found') } },
      publicKey,
    ),
    (error: unknown) => (
      error instanceof Error &&
      error.message.includes(publicKey) &&
      error.message.includes('funded on Testnet') &&
      'statusCode' in error &&
      error.statusCode === 503
    ),
  )
})

test('accepts a signed native XLM smart-account transfer payload', () => {
  assert.doesNotThrow(() => validateTransferPayload(createTransferPayload()))
})

test('rejects transfers to token contracts other than native XLM', () => {
  const otherContract = Address.fromString(
    deriveEd25519SmartAccountAddress(Keypair.random().secret()),
  ).toString()

  assert.throws(
    () => validateTransferPayload(createTransferPayload(otherContract)),
    /only native xlm transfers are supported/i,
  )
})

test('allows the local Vite origin to reach the transfer API', async () => {
  const request = new Request(transferUrl, {
    method: 'OPTIONS',
    headers: { origin: 'http://localhost:5173' },
  })

  const result = await handleTransferRequest(request)

  assert.equal(result.status, 204)
  assert.equal(result.headers.get('access-control-allow-origin'), 'http://localhost:5173')
})

test('rejects transfer requests from unapproved origins', async () => {
  const request = new Request(transferUrl, {
    method: 'POST',
    headers: {
      origin: 'https://unrelated.example',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ func: 'AAAA', auth: ['AAAA'] }),
  })

  const result = await handleTransferRequest(request)

  assert.equal(result.status, 403)
  assert.deepEqual(await result.json(), { success: false, error: 'Origin not allowed.' })
})

test('rejects malformed Stellar XDR before accessing the fee payer', async () => {
  const request = new Request(transferUrl, {
    method: 'POST',
    headers: {
      origin: transferUrl.replace('/api/transfer', ''),
      'content-type': 'application/json',
    },
    body: JSON.stringify({ func: 'AAAA', auth: ['AAAA'] }),
  })

  const result = await handleTransferRequest(request)

  assert.equal(result.status, 400)
  assert.deepEqual(await result.json(), {
    success: false,
    error: 'The transfer request contains invalid Stellar XDR.',
  })
})
