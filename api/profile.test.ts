import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleProfileRequest } from './profile.ts'

const profileUrl = 'https://fam-pay-hackathon-project.vercel.app/api/profile'

test('requires a session before returning a profile', async () => {
  const response = await handleProfileRequest(
    new Request(`${profileUrl}?action=profile`),
  )

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), {
    error: 'Sign in before managing your profile.',
  })
})

test('rejects profile mutations from an untrusted origin', async () => {
  const response = await handleProfileRequest(
    new Request(profileUrl, {
      method: 'POST',
      headers: {
        origin: 'https://unrelated.example',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ action: 'challenge' }),
    }),
  )

  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: 'Origin not allowed.' })
})

test('rejects malformed JSON without reaching profile services', async () => {
  const response = await handleProfileRequest(
    new Request(profileUrl, {
      method: 'POST',
      headers: {
        origin: 'https://fam-pay-hackathon-project.vercel.app',
        'content-type': 'application/json',
      },
      body: '{',
    }),
  )

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Expected a valid JSON request.' })
})
