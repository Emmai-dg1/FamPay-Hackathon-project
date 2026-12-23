import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Keypair } from '@stellar/stellar-sdk'
import profiles from './profiles.ts'

const profileUrl = 'https://fam-pay-hackathon-project.vercel.app/api/profiles'

function signedProfileRequest(timestamp: number, signature: string): Request {
  const keypair = Keypair.random()
  return new Request(profileUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-fampay-public-key': keypair.publicKey(),
      'x-fampay-timestamp': String(timestamp),
      'x-fampay-signature': signature,
    },
    body: JSON.stringify({
      handle: 'test_user',
      display_name: 'Test User',
      public_key: keypair.publicKey(),
    }),
  })
}

test('rejects signed profile writes with an expired timestamp before database access', async () => {
  const response = await profiles(
    signedProfileRequest(Date.now() - 2 * 60 * 1000 - 1, Buffer.alloc(64).toString('base64url')),
  )

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), {
    error: 'The request timestamp is invalid or expired.',
  })
})

test('rejects invalid Ed25519 signatures before database access', async () => {
  const response = await profiles(
    signedProfileRequest(Date.now(), Buffer.alloc(64).toString('base64url')),
  )

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'The request signature is invalid.' })
})
