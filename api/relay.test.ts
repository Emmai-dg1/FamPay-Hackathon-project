import assert from 'node:assert/strict'
import { test } from 'node:test'
import { handleRelayRequest } from './relay.ts'

const relayUrl = 'https://fam-pay-hackathon-project.vercel.app/api/relay'

test('allows the FamPay Vite origin for browser relay requests', async () => {
  const request = new Request(relayUrl, {
    method: 'OPTIONS',
    headers: {
      origin: 'http://localhost:5173',
      'access-control-request-method': 'POST',
    },
  })

  const result = await handleRelayRequest(request)

  assert.equal(result.status, 204)
  assert.equal(result.headers.get('access-control-allow-origin'), 'http://localhost:5173')
})

test('rejects relay requests from unapproved origins', async () => {
  const request = new Request(relayUrl, {
    method: 'POST',
    headers: {
      origin: 'https://unrelated.example',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ func: 'AAAA', auth: ['AAAA'] }),
  })

  const result = await handleRelayRequest(request)

  assert.equal(result.status, 403)
  assert.deepEqual(await result.json(), { success: false, error: 'Origin not allowed.' })
})

test('rejects invalid XDR before attempting a relay submission', async () => {
  const request = new Request(relayUrl, {
    method: 'POST',
    headers: {
      origin: 'https://fam-pay-hackathon-project.vercel.app',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ func: 'AAAA', auth: ['AAAA'] }),
  })

  const result = await handleRelayRequest(request)

  assert.equal(result.status, 400)
  assert.deepEqual(await result.json(), {
    success: false,
    error: 'The relay payload contains invalid Stellar XDR.',
  })
})
