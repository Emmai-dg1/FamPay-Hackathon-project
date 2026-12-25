import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Keypair, StrKey } from '@stellar/stellar-sdk'
import type { Signer } from 'smart-account-kit-bindings'
import {
  deriveEd25519SmartAccountAddress,
  createEd25519TransferKit,
  fundTestnetSmartAccount,
  formatEd25519RecoveryDetails,
  generateEd25519RecoveryKey,
  isValidTestnetRecipientAddress,
  matchesEd25519Signer,
  parseEd25519RecoveryDetails,
  sendTestnetXlm,
} from '../src/lib/ed25519Account.ts'
import { formatXlmBalance } from '../src/lib/stellarBalance.ts'

const verifierAddress = 'CAAVTMCBXEIBPR64EAASKFXERVPYFZA2JYP5A3BG6PESWEFUJX5IHKN4'
const publicKey = new Uint8Array(32).fill(7)

function externalSigner(verifier: string, key: Uint8Array): Signer {
  return { tag: 'External', values: [verifier, key] }
}

test('accepts the configured Ed25519 verifier and matching public key', () => {
  assert.equal(matchesEd25519Signer(externalSigner(verifierAddress, publicKey), publicKey), true)
})

test('rejects a signer with a different public key or verifier', () => {
  assert.equal(
    matchesEd25519Signer(externalSigner(verifierAddress, new Uint8Array(32).fill(8)), publicKey),
    false,
  )
  assert.equal(
    matchesEd25519Signer(externalSigner('CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF', publicKey), publicKey),
    false,
  )
})

test('rejects delegated signers', () => {
  const delegatedSigner: Signer = {
    tag: 'Delegated',
    values: ['GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF'],
  }

  assert.equal(matchesEd25519Signer(delegatedSigner, publicKey), false)
})

test('parses both account address and secret key from recovery details', () => {
  assert.deepEqual(
    parseEd25519RecoveryDetails(
      'FamPay Stellar Testnet Ed25519 recovery details\n\nSmart account: C123\nSecret key: S456\nCreation transaction: TX789\n',
    ),
    { contractId: 'C123', secretKey: 'S456', transactionHash: 'TX789' },
  )
})

test('downloaded recovery details include the account address required for login', () => {
  const contents = formatEd25519RecoveryDetails({
    contractId: 'C123',
    signerAddress: 'G456',
    secretKey: 'S789',
    transactionHash: 'TX012',
  })

  assert.match(contents, /^Smart account: C123$/m)
  assert.deepEqual(parseEd25519RecoveryDetails(contents), {
    contractId: 'C123',
    secretKey: 'S789',
    transactionHash: 'TX012',
  })
})

test('does not accept a key-only recovery file for login', () => {
  assert.equal(parseEd25519RecoveryDetails('Secret key: S456\n'), null)
})

test('derives a stable smart-account address from a recovery key', () => {
  const recoveryKey = Keypair.random().secret()
  const anotherRecoveryKey = Keypair.random().secret()
  const address = deriveEd25519SmartAccountAddress(recoveryKey)

  assert.equal(address, deriveEd25519SmartAccountAddress(recoveryKey))
  assert.notEqual(address, deriveEd25519SmartAccountAddress(anotherRecoveryKey))
  assert.equal(StrKey.isValidContract(address), true)
})

test('initializes the transfer kit with its relayer and recovery signer', () => {
  const secretKey = generateEd25519RecoveryKey()
  const contractId = deriveEd25519SmartAccountAddress(secretKey)
  const kit = createEd25519TransferKit(secretKey, contractId)

  assert.equal(kit.isConnected, true)
  assert.ok(kit.wallet)
  assert.ok(kit.relayer)
  assert.notEqual(kit.deployerPublicKey, Keypair.fromSecret(secretKey).publicKey())
  assert.equal(
    kit.externalSigners.canSignEd25519(Keypair.fromSecret(secretKey).rawPublicKey()),
    true,
  )
})

test('generated recovery details restore the same key-only login address', () => {
  const secretKey = generateEd25519RecoveryKey()
  const contractId = deriveEd25519SmartAccountAddress(secretKey)
  const recoveryFile = formatEd25519RecoveryDetails({
    contractId,
    signerAddress: Keypair.fromSecret(secretKey).publicKey(),
    secretKey,
  })
  const details = parseEd25519RecoveryDetails(recoveryFile)

  assert.ok(details)
  assert.equal(details.secretKey, secretKey)
  assert.equal(details.contractId, contractId)
  assert.equal(deriveEd25519SmartAccountAddress(details.secretKey), contractId)
})

test('rejects invalid funding addresses before making network requests', async () => {
  await assert.rejects(
    fundTestnetSmartAccount(Keypair.random().secret(), 'invalid'),
    /smart-account address is invalid/i,
  )
})

test('accepts Stellar account and smart-account recipients', () => {
  const recoveryKey = Keypair.random().secret()
  const smartAccountAddress = deriveEd25519SmartAccountAddress(recoveryKey)
  const stellarPublicKey = Keypair.random().publicKey()

  assert.equal(isValidTestnetRecipientAddress(stellarPublicKey), true)
  assert.equal(isValidTestnetRecipientAddress(smartAccountAddress), true)
  assert.equal(isValidTestnetRecipientAddress('invalid'), false)
})

test('validates recipient addresses against the selected transfer type', () => {
  const stellarPublicKey = Keypair.random().publicKey()
  const smartAccountAddress = deriveEd25519SmartAccountAddress(Keypair.random().secret())

  assert.equal(isValidTestnetRecipientAddress(stellarPublicKey, 'stellar-public-key'), true)
  assert.equal(isValidTestnetRecipientAddress(stellarPublicKey, 'smart-account-address'), false)
  assert.equal(isValidTestnetRecipientAddress(smartAccountAddress, 'smart-account-address'), true)
  assert.equal(isValidTestnetRecipientAddress(smartAccountAddress, 'stellar-public-key'), false)
})

test('validates transfer recipient and amount before making network requests', async () => {
  const secretKey = Keypair.random().secret()
  const contractId = deriveEd25519SmartAccountAddress(secretKey)
  const recipientAddress = Keypair.random().publicKey()
  const recipientContract = deriveEd25519SmartAccountAddress(Keypair.random().secret())

  await assert.rejects(
    sendTestnetXlm(secretKey, contractId, 'invalid', 1),
    /stellar account \(g\.\.\.\) or smart-account address \(c\.\.\.\)/i,
  )
  await assert.rejects(
    sendTestnetXlm(secretKey, contractId, recipientAddress, 1, 'smart-account-address'),
    /smart-account address starting with c/i,
  )
  await assert.rejects(
    sendTestnetXlm(secretKey, contractId, recipientContract, 1, 'stellar-public-key'),
    /stellar public key starting with g/i,
  )
  await assert.rejects(
    sendTestnetXlm(secretKey, contractId, recipientAddress, 0),
    /amount greater than zero/i,
  )
})

test('formats Testnet XLM balances from stroops without inventing precision', () => {
  assert.equal(formatXlmBalance(0n), '0')
  assert.equal(formatXlmBalance(10_000_000n), '1')
  assert.equal(formatXlmBalance(12_345_678n), '1.2345678')
  assert.equal(formatXlmBalance(10_000_001n), '1.0000001')
})
