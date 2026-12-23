import { neon } from '@neondatabase/serverless'
import type { NeonQueryFunction } from '@neondatabase/serverless'
import { Keypair } from '@stellar/stellar-sdk'

const MAX_BODY_BYTES = 16 * 1024
const MAX_CLOCK_SKEW_MS = 2 * 60 * 1000

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new ApiError('Database service is not configured. Add DATABASE_URL in Vercel.', 503)
  }
  return neon(databaseUrl)
}

export async function readJsonBody(request: Request): Promise<{
  bytes: Uint8Array
  value: Record<string, unknown>
}> {
  const bytes = new Uint8Array(await request.arrayBuffer())
  if (bytes.byteLength > MAX_BODY_BYTES) {
    throw new ApiError('The request is too large.', 413)
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new ApiError('Content-Type must be application/json.', 415)
  }

  let value: unknown
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new ApiError('Expected a valid JSON request.', 400)
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError('Expected a JSON object.', 400)
  }
  return { bytes, value: value as Record<string, unknown> }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[\da-zA-Z_-]+$/.test(value)) return null
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0))
  } catch {
    return null
  }
}

export async function authenticateRequest(
  request: Request,
  body: Uint8Array,
): Promise<{ publicKey: string; sql: NeonQueryFunction<false, false> }> {
  const publicKey = request.headers.get('x-fampay-public-key')
  const timestampText = request.headers.get('x-fampay-timestamp')
  const encodedSignature = request.headers.get('x-fampay-signature')
  if (!publicKey || !timestampText || !encodedSignature) {
    throw new ApiError('A signed request is required.', 401)
  }

  let signer: Keypair
  try {
    signer = Keypair.fromPublicKey(publicKey)
  } catch {
    throw new ApiError('The request signature is invalid.', 401)
  }

  if (!/^\d{13}$/.test(timestampText)) {
    throw new ApiError('The request timestamp is invalid or expired.', 401)
  }
  const timestamp = Number(timestampText)
  if (!Number.isSafeInteger(timestamp) || Math.abs(Date.now() - timestamp) > MAX_CLOCK_SKEW_MS) {
    throw new ApiError('The request timestamp is invalid or expired.', 401)
  }

  const signature = decodeBase64Url(encodedSignature)
  if (!signature || signature.byteLength !== 64) {
    throw new ApiError('The request signature is invalid.', 401)
  }

  const url = new URL(request.url)
  const path = `${url.pathname}${url.search}`
  const bodyHash = toHex(
    new Uint8Array(await crypto.subtle.digest('SHA-256', toArrayBuffer(body))),
  )
  const message = new TextEncoder().encode(
    `${request.method.toUpperCase()} ${path} ${timestampText} ${bodyHash}`,
  )
  let validSignature = false
  try {
    validSignature = signer.verify(message, signature)
  } catch {
    throw new ApiError('The request signature is invalid.', 401)
  }
  if (!validSignature) {
    throw new ApiError('The request signature is invalid.', 401)
  }

  const signatureHash = toHex(
    new Uint8Array(await crypto.subtle.digest('SHA-256', toArrayBuffer(signature))),
  )
  const sql = getDatabase()
  await sql`DELETE FROM api_signature_replays
    WHERE created_at < NOW() - INTERVAL '5 minutes'`
  const inserted = await sql`
    INSERT INTO api_signature_replays (signature_hash)
    VALUES (${signatureHash})
    ON CONFLICT DO NOTHING
    RETURNING signature_hash
  `
  if (inserted.length !== 1) {
    throw new ApiError('This signed request has already been used.', 409)
  }
  return { publicKey, sql }
}

export function requireHandle(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ApiError('A handle is required.', 400)
  }
  const handle = value.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
    throw new ApiError('Handles must be 3 to 20 characters: a-z, 0-9, or underscore.', 400)
  }
  return handle
}

export function requireDisplayName(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ApiError('A display name is required.', 400)
  }
  const displayName = value.trim()
  if (
    displayName.length < 1 ||
    displayName.length > 80 ||
    hasControlCharacters(displayName)
  ) {
    throw new ApiError('Display names must be 1 to 80 characters without control characters.', 400)
  }
  return displayName
}

export function requireLabel(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ApiError('A label is required.', 400)
  }
  const label = value.trim()
  if (label.length < 1 || label.length > 40 || hasControlCharacters(label)) {
    throw new ApiError('Labels must be 1 to 40 characters without control characters.', 400)
  }
  return label
}

function hasControlCharacters(value: string): boolean {
  for (const character of value) {
    const code = character.charCodeAt(0)
    if (code <= 31 || (code >= 127 && code <= 159)) return true
  }
  return false
}

export async function withApiErrors(
  service: string,
  operation: () => Promise<Response>,
): Promise<Response> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof ApiError) {
      return jsonResponse({ error: error.message }, error.status)
    }
    console.error(`Unexpected FamPay ${service} API error.`, {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return jsonResponse({ error: 'The service is temporarily unavailable.' }, 500)
  }
}
