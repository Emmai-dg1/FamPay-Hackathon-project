import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Signer } from 'smart-account-kit-bindings'
import { matchesEd25519Signer } from '../src/lib/ed25519Account.ts'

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
