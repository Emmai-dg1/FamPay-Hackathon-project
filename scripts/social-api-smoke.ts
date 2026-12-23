import { createHash } from 'node:crypto'
import { Keypair } from '@stellar/stellar-sdk'

const apiBaseUrl = (process.env.FAMPAY_API_BASE_URL ?? 'http://localhost:3000/api').replace(/\/+$/, '')

function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url')
}

async function signedRequest(
  keypair: Keypair,
  method: string,
  path: string,
  value?: Record<string, string>,
): Promise<Record<string, unknown>> {
  const body = value ? JSON.stringify(value) : ''
  const timestamp = String(Date.now())
  const bodyHash = createHash('sha256').update(body).digest('hex')
  const message = `${method} ${path} ${timestamp} ${bodyHash}`
  const signature = base64Url(keypair.sign(Buffer.from(message, 'utf8')))
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers: {
      'x-fampay-public-key': keypair.publicKey(),
      'x-fampay-timestamp': timestamp,
      'x-fampay-signature': signature,
      ...(value ? { 'content-type': 'application/json' } : {}),
    },
    ...(value ? { body } : {}),
  })
  const result = await response.json() as Record<string, unknown>
  if (!response.ok) {
    throw new Error(`${method} ${path} returned ${response.status}: ${JSON.stringify(result)}`)
  }
  return result
}

function requireRecord(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Unexpected ${name} response.`)
  }
  return value as Record<string, unknown>
}

const suffix = createHash('sha256').update(String(Date.now())).digest('hex').slice(0, 12)
const first = Keypair.random()
const second = Keypair.random()
const firstHandle = `test_a_${suffix}`
const secondHandle = `test_b_${suffix}`

await signedRequest(first, 'POST', '/profiles', {
  handle: firstHandle,
  display_name: 'FamPay Test A',
  public_key: first.publicKey(),
})
await signedRequest(second, 'POST', '/profiles', {
  handle: secondHandle,
  display_name: 'FamPay Test B',
  public_key: second.publicKey(),
})

const createLinkResult = await signedRequest(first, 'POST', '/links', {
  handle: secondHandle,
  requester_label: 'Test family member',
})
const createdLink = requireRecord(createLinkResult.link, 'link creation')
if (typeof createdLink.id !== 'string') {
  throw new Error('The link creation response did not include a request ID.')
}

await signedRequest(second, 'POST', '/links/respond', {
  request_id: createdLink.id,
  status: 'accepted',
  addressee_label: 'Test relative',
})

const firstLinksResult = await signedRequest(first, 'GET', '/links')
const firstLinks = requireRecord(firstLinksResult, 'link list')
if (
  !Array.isArray(firstLinks.links) ||
  !firstLinks.links.some((link) =>
    typeof link === 'object' &&
    link !== null &&
    'id' in link &&
    link.id === createdLink.id &&
    'status' in link &&
    link.status === 'accepted'
  )
) {
  throw new Error('The accepted link was not present in the requester link list.')
}

console.log(`Smoke test passed for @${firstHandle} and @${secondHandle}.`)
