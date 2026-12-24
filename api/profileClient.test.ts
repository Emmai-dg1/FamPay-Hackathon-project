import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Keypair } from '@stellar/stellar-sdk'
import { deriveEd25519SmartAccountAddress } from '../src/lib/ed25519Account.ts'
import { authenticateProfileSession } from '../src/lib/profileApi.ts'

test('profile login signs a challenge without sending the recovery secret', async () => {
  const keypair = Keypair.random()
  const secretKey = keypair.secret()
  const requests: Array<{ body: string; url: string }> = []
  const originalFetch = globalThis.fetch
  let requestIndex = 0

  globalThis.fetch = async (input, init) => {
    requests.push({
      body: typeof init?.body === 'string' ? init.body : '',
      url: String(input),
    })
    requestIndex += 1
    return requestIndex === 1
      ? Response.json({ challengeId: 'challenge-1', message: 'FamPay sign-in challenge' })
      : Response.json({ authenticated: true })
  }

  try {
    await authenticateProfileSession({
      contractId: deriveEd25519SmartAccountAddress(secretKey),
      signerAddress: keypair.publicKey(),
      secretKey,
    })
  } finally {
    globalThis.fetch = originalFetch
  }

  assert.equal(requests.length, 2)
  assert.ok(requests.every((request) => !request.body.includes(secretKey)))
  const loginBody = JSON.parse(requests[1].body) as { action: string; signature: string }
  assert.equal(loginBody.action, 'login')
  assert.notEqual(loginBody.signature, secretKey)
})
