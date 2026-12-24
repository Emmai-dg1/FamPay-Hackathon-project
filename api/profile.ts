import { neon } from '@neondatabase/serverless'
import { Keypair, Networks, StrKey } from '@stellar/stellar-sdk'
import { Client } from 'smart-account-kit-bindings'
import { matchesEd25519Signer } from '../src/lib/ed25519Account.ts'

export const config = { runtime: 'edge' }

const SESSION_COOKIE = 'fampay_session'
const SESSION_LIFETIME_SECONDS = 12 * 60 * 60
const CHALLENGE_LIFETIME_MS = 5 * 60 * 1000
const MAX_BODY_BYTES = 16 * 1024
const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org'

interface ApiSession {
  walletId: string
  signerAddress: string
  expiresAt: number
}

interface ProfileRequestBody {
  action?: unknown
  walletId?: unknown
  signerAddress?: unknown
  challengeId?: unknown
  signature?: unknown
  displayName?: unknown
  phone?: unknown
  email?: unknown
  recipientWalletId?: unknown
  requestId?: unknown
  status?: unknown
}

class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers)
  responseHeaders.set('Content-Type', 'application/json; charset=utf-8')
  responseHeaders.set('Cache-Control', 'no-store')
  return new Response(JSON.stringify(body), { status, headers: responseHeaders })
}

function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new ApiError('Profile services are not configured. Add DATABASE_URL in Vercel.', 503)
  }
  return neon(databaseUrl)
}

function getSessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim()
  if (!secret || secret.length < 32) {
    throw new ApiError(
      'Set a server-only SESSION_SECRET of at least 32 characters in Vercel for Production and Preview, then redeploy.',
      503,
    )
  }
  return new TextEncoder().encode(secret)
}

function getEncryptionKeyBytes(): Uint8Array {
  const key = process.env.PROFILE_ENCRYPTION_KEY?.trim()
  if (!key || !/^[\da-f]{64}$/i.test(key)) {
    throw new ApiError('Profile contact encryption is not configured in Vercel.', 503)
  }
  return Uint8Array.from(key.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16))
}

function copyToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[\w-]+$/.test(value)) return null
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0))
  } catch {
    return null
  }
}

async function encryptContact(value: string | null): Promise<string | null> {
  if (!value) return null
  const key = await crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(getEncryptionKeyBytes()),
    'AES-GCM',
    false,
    ['encrypt'],
  )
  const ivBytes = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: copyToArrayBuffer(ivBytes) },
    key,
    copyToArrayBuffer(new TextEncoder().encode(value)),
  )
  return `${encodeBase64Url(ivBytes)}.${encodeBase64Url(new Uint8Array(ciphertext))}`
}

async function decryptContact(value: string | null): Promise<string> {
  if (!value) return ''
  const [encodedIv, encodedCiphertext] = value.split('.')
  const iv = decodeBase64Url(encodedIv ?? '')
  const ciphertext = decodeBase64Url(encodedCiphertext ?? '')
  if (!iv || !ciphertext || iv.length !== 12) {
    throw new ApiError('Stored profile contact data is invalid.', 500)
  }
  const key = await crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(getEncryptionKeyBytes()),
    'AES-GCM',
    false,
    ['decrypt'],
  )
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: copyToArrayBuffer(iv) },
    key,
    copyToArrayBuffer(ciphertext),
  )
  return new TextDecoder().decode(plaintext)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readJson(request: Request): Promise<ProfileRequestBody> {
  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    throw new ApiError('The request is too large.', 413)
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new ApiError('Expected a valid JSON request.', 400)
  }
  if (!isRecord(value)) throw new ApiError('Expected a JSON object.', 400)
  return value
}

function requireSameOrigin(request: Request): void {
  const origin = request.headers.get('origin')
  if (!origin) return
  try {
    if (new URL(origin).origin === new URL(request.url).origin) return
  } catch {
    throw new ApiError('Origin not allowed.', 403)
  }
  throw new ApiError('Origin not allowed.', 403)
}

function requireWalletId(value: unknown): string {
  if (typeof value !== 'string' || !StrKey.isValidContract(value)) {
    throw new ApiError('A valid smart-account address is required.', 400)
  }
  return value
}

function requireSignerAddress(value: unknown): string {
  if (typeof value !== 'string') throw new ApiError('A valid signer address is required.', 400)
  try {
    Keypair.fromPublicKey(value)
    return value
  } catch {
    throw new ApiError('A valid signer address is required.', 400)
  }
}

async function signSession(session: ApiSession): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(getSessionSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const payload = encodeBase64Url(new TextEncoder().encode(JSON.stringify(session)))
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      'HMAC',
      key,
      copyToArrayBuffer(new TextEncoder().encode(payload)),
    ),
  )
  return `${payload}.${encodeBase64Url(signature)}`
}

function readCookie(request: Request, name: string): string | null {
  const cookies = request.headers.get('cookie')?.split(';') ?? []
  for (const cookie of cookies) {
    const [key, ...value] = cookie.trim().split('=')
    if (key === name) return value.join('=') || null
  }
  return null
}

async function readSession(request: Request): Promise<ApiSession | null> {
  const token = readCookie(request, SESSION_COOKIE)
  if (!token) return null
  const [payload, encodedSignature, ...extra] = token.split('.')
  if (!payload || !encodedSignature || extra.length > 0) return null
  const signature = decodeBase64Url(encodedSignature)
  if (!signature) return null

  const key = await crypto.subtle.importKey(
    'raw',
    copyToArrayBuffer(getSessionSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    copyToArrayBuffer(signature),
    copyToArrayBuffer(new TextEncoder().encode(payload)),
  )
  if (!valid) return null

  const decoded = decodeBase64Url(payload)
  if (!decoded) return null
  let data: unknown
  try {
    data = JSON.parse(new TextDecoder().decode(decoded))
  } catch {
    return null
  }
  if (
    !isRecord(data) ||
    typeof data.walletId !== 'string' ||
    typeof data.signerAddress !== 'string' ||
    typeof data.expiresAt !== 'number' ||
    data.expiresAt <= Date.now() ||
    !StrKey.isValidContract(data.walletId)
  ) {
    return null
  }
  return {
    walletId: data.walletId,
    signerAddress: data.signerAddress,
    expiresAt: data.expiresAt,
  }
}

function sessionCookie(value: string, request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_LIFETIME_SECONDS}${secure}`
}

function clearSessionCookie(request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`
}

async function verifySignerOnChain(walletId: string, signerAddress: string): Promise<boolean> {
  const keypair = Keypair.fromPublicKey(signerAddress)
  const client = new Client({
    contractId: walletId,
    networkPassphrase: Networks.TESTNET,
    rpcUrl: TESTNET_RPC_URL,
  })
  const { result: ruleCount } = await client.get_context_rules_count()
  if (!Number.isSafeInteger(ruleCount) || ruleCount < 1 || ruleCount > 100) return false

  for (let ruleId = 0; ruleId < ruleCount; ruleId += 1) {
    const { result: rule } = await client.get_context_rule({ context_rule_id: ruleId })
    if (rule.signers.some((signer) => matchesEd25519Signer(signer, keypair.rawPublicKey()))) {
      return true
    }
  }
  return false
}

async function createChallenge(body: ProfileRequestBody): Promise<Response> {
  getSessionSecret()
  const walletId = requireWalletId(body.walletId)
  const signerAddress = requireSignerAddress(body.signerAddress)
  const sql = getDatabase()
  await sql`DELETE FROM auth_challenges WHERE expires_at < NOW() - INTERVAL '1 day'`
  const recent = await sql`
    SELECT COUNT(*)::int AS count
    FROM auth_challenges
    WHERE wallet_id = ${walletId}
      AND created_at > NOW() - INTERVAL '1 minute'
  `
  if (Number(recent[0]?.count ?? 0) >= 5) {
    throw new ApiError('Too many sign-in attempts. Wait a minute and try again.', 429)
  }

  const id = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + CHALLENGE_LIFETIME_MS)
  const message = [
    'FamPay profile sign-in',
    `Smart account: ${walletId}`,
    `Signer: ${signerAddress}`,
    `Challenge: ${id}`,
    `Expires: ${expiresAt.toISOString()}`,
  ].join('\n')
  await sql`
    INSERT INTO auth_challenges (id, wallet_id, signer_address, message, expires_at)
    VALUES (${id}, ${walletId}, ${signerAddress}, ${message}, ${expiresAt.toISOString()})
  `
  return jsonResponse({ challengeId: id, message })
}

async function createSession(
  body: ProfileRequestBody,
  request: Request,
): Promise<Response> {
  if (typeof body.challengeId !== 'string' || typeof body.signature !== 'string') {
    throw new ApiError('The signed login challenge is required.', 400)
  }
  const signature = decodeBase64Url(body.signature)
  if (!signature || signature.length !== 64) {
    throw new ApiError('The login signature is invalid.', 401)
  }
  const sql = getDatabase()
  const rows = await sql`
    SELECT wallet_id, signer_address, message, expires_at, consumed_at
    FROM auth_challenges
    WHERE id = ${body.challengeId}
    LIMIT 1
  `
  const challenge = rows[0]
  if (
    !challenge ||
    challenge.consumed_at ||
    new Date(String(challenge.expires_at)).getTime() <= Date.now()
  ) {
    throw new ApiError('This sign-in challenge expired. Try again.', 401)
  }

  const walletId = String(challenge.wallet_id)
  const signerAddress = String(challenge.signer_address)
  const message = String(challenge.message)
  const signer = Keypair.fromPublicKey(signerAddress)
  if (!signer.verify(new TextEncoder().encode(message), signature)) {
    throw new ApiError('The recovery key did not sign this login request.', 401)
  }
  if (!(await verifySignerOnChain(walletId, signerAddress))) {
    throw new ApiError('This key is not a signer on the requested smart account.', 401)
  }

  const consumed = await sql`
    UPDATE auth_challenges
    SET consumed_at = NOW()
    WHERE id = ${body.challengeId}
      AND consumed_at IS NULL
      AND expires_at > NOW()
    RETURNING id
  `
  if (consumed.length !== 1) {
    throw new ApiError('This sign-in challenge was already used. Try again.', 401)
  }

  const session: ApiSession = {
    walletId,
    signerAddress,
    expiresAt: Date.now() + SESSION_LIFETIME_SECONDS * 1000,
  }
  const token = await signSession(session)
  return jsonResponse(
    { authenticated: true },
    200,
    { 'Set-Cookie': sessionCookie(token, request) },
  )
}

async function readProfile(session: ApiSession): Promise<Response> {
  const sql = getDatabase()
  const rows = await sql`
    SELECT display_name, phone_ciphertext, email_ciphertext
    FROM profiles
    WHERE wallet_id = ${session.walletId}
    LIMIT 1
  `
  const profile = rows[0]
  if (!profile) return jsonResponse({ profile: null })
  return jsonResponse({
    profile: {
      displayName: String(profile.display_name),
      phone: await decryptContact(profile.phone_ciphertext ? String(profile.phone_ciphertext) : null),
      email: await decryptContact(profile.email_ciphertext ? String(profile.email_ciphertext) : null),
    },
  })
}

async function saveProfile(
  session: ApiSession,
  body: ProfileRequestBody,
): Promise<Response> {
  if (
    typeof body.displayName !== 'string' ||
    typeof body.phone !== 'string' ||
    typeof body.email !== 'string'
  ) {
    throw new ApiError('Name, phone number, and email must be text values.', 400)
  }
  const displayName = body.displayName.trim()
  const phone = body.phone.trim()
  const email = body.email.trim().toLowerCase()
  if (displayName.length < 1 || displayName.length > 80) {
    throw new ApiError('Enter a name between 1 and 80 characters.', 400)
  }
  if (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) {
    throw new ApiError('Enter a valid phone number.', 400)
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new ApiError('Enter a valid email address.', 400)
  }

  const [phoneCiphertext, emailCiphertext] = await Promise.all([
    encryptContact(phone || null),
    encryptContact(email || null),
  ])
  const sql = getDatabase()
  await sql`
    INSERT INTO profiles (wallet_id, display_name, phone_ciphertext, email_ciphertext)
    VALUES (${session.walletId}, ${displayName}, ${phoneCiphertext}, ${emailCiphertext})
    ON CONFLICT (wallet_id) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      phone_ciphertext = EXCLUDED.phone_ciphertext,
      email_ciphertext = EXCLUDED.email_ciphertext,
      updated_at = NOW()
  `
  return jsonResponse({ profile: { displayName, phone, email } })
}

async function searchProfiles(session: ApiSession, query: string): Promise<Response> {
  const normalizedQuery = query.trim().slice(0, 60)
  if (normalizedQuery.length < 2) {
    throw new ApiError('Enter at least 2 characters to search FamPay members.', 400)
  }
  const sql = getDatabase()
  const rows = await sql`
    SELECT wallet_id, display_name
    FROM profiles
    WHERE wallet_id <> ${session.walletId}
      AND POSITION(LOWER(${normalizedQuery}) IN LOWER(display_name)) > 0
      AND NOT EXISTS (
        SELECT 1
        FROM family_requests r
        WHERE r.status IN ('pending', 'accepted')
          AND (
            (r.requester_wallet_id = ${session.walletId} AND r.recipient_wallet_id = profiles.wallet_id)
            OR (r.requester_wallet_id = profiles.wallet_id AND r.recipient_wallet_id = ${session.walletId})
          )
      )
    ORDER BY LOWER(display_name), wallet_id
    LIMIT 10
  `
  return jsonResponse({
    users: rows.map((row) => ({
      walletId: String(row.wallet_id),
      displayName: String(row.display_name),
    })),
  })
}

async function readFamilyData(session: ApiSession): Promise<Response> {
  const sql = getDatabase()
  const [incoming, outgoing, family] = await Promise.all([
    sql`
      SELECT r.id::text AS id, r.created_at::text AS "createdAt",
        p.wallet_id AS "walletId", p.display_name AS "displayName"
      FROM family_requests r
      JOIN profiles p ON p.wallet_id = r.requester_wallet_id
      WHERE r.recipient_wallet_id = ${session.walletId} AND r.status = 'pending'
      ORDER BY r.created_at DESC
    `,
    sql`
      SELECT r.id::text AS id, r.created_at::text AS "createdAt",
        p.wallet_id AS "walletId", p.display_name AS "displayName"
      FROM family_requests r
      JOIN profiles p ON p.wallet_id = r.recipient_wallet_id
      WHERE r.requester_wallet_id = ${session.walletId} AND r.status = 'pending'
      ORDER BY r.created_at DESC
    `,
    sql`
      SELECT DISTINCT p.wallet_id AS "walletId", p.display_name AS "displayName"
      FROM family_requests r
      JOIN profiles p ON p.wallet_id = CASE
        WHEN r.requester_wallet_id = ${session.walletId} THEN r.recipient_wallet_id
        ELSE r.requester_wallet_id
      END
      WHERE r.status = 'accepted'
        AND (${session.walletId} = r.requester_wallet_id OR ${session.walletId} = r.recipient_wallet_id)
      ORDER BY "displayName"
    `,
  ])
  return jsonResponse({ incoming, outgoing, family })
}

async function createFamilyRequest(
  session: ApiSession,
  body: ProfileRequestBody,
): Promise<Response> {
  const recipientWalletId = requireWalletId(body.recipientWalletId)
  if (recipientWalletId === session.walletId) {
    throw new ApiError('You cannot add your own account as a family member.', 400)
  }
  const sql = getDatabase()
  const sender = await sql`
    SELECT wallet_id FROM profiles WHERE wallet_id = ${session.walletId} LIMIT 1
  `
  if (sender.length !== 1) {
    throw new ApiError('Set up your profile before sending a family request.', 409)
  }
  const recipient = await sql`
    SELECT wallet_id FROM profiles WHERE wallet_id = ${recipientWalletId} LIMIT 1
  `
  if (recipient.length !== 1) {
    throw new ApiError('That person does not have a FamPay profile yet.', 404)
  }
  const existingRequest = await sql`
    SELECT id FROM family_requests
    WHERE status IN ('pending', 'accepted')
      AND ((requester_wallet_id = ${session.walletId} AND recipient_wallet_id = ${recipientWalletId})
        OR (requester_wallet_id = ${recipientWalletId} AND recipient_wallet_id = ${session.walletId}))
    LIMIT 1
  `
  if (existingRequest.length > 0) {
    throw new ApiError('A request is already pending or this person is already in your family circle.', 409)
  }
  const id = crypto.randomUUID()
  const inserted = await sql`
    INSERT INTO family_requests (id, requester_wallet_id, recipient_wallet_id, status)
    VALUES (${id}, ${session.walletId}, ${recipientWalletId}, 'pending')
    ON CONFLICT DO NOTHING
    RETURNING id
  `
  if (inserted.length !== 1) {
    throw new ApiError('A family request to this person is already pending.', 409)
  }
  return jsonResponse({ requestId: id, status: 'pending' }, 201)
}

async function respondToFamilyRequest(
  session: ApiSession,
  body: ProfileRequestBody,
): Promise<Response> {
  if (typeof body.requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.requestId)) {
    throw new ApiError('A valid family request ID is required.', 400)
  }
  if (body.status !== 'accepted' && body.status !== 'declined') {
    throw new ApiError('Choose whether to accept or decline this request.', 400)
  }
  const sql = getDatabase()
  const updated = await sql`
    UPDATE family_requests
    SET status = ${body.status}, updated_at = NOW()
    WHERE id = ${body.requestId}
      AND recipient_wallet_id = ${session.walletId}
      AND status = 'pending'
    RETURNING id
  `
  if (updated.length !== 1) {
    throw new ApiError('This request is unavailable or has already been answered.', 404)
  }
  return jsonResponse({ requestId: body.requestId, status: body.status })
}

export async function handleProfileRequest(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    const action = url.searchParams.get('action') ?? 'profile'
    if (request.method === 'OPTIONS') return new Response(null, { status: 204 })
    if (!['GET', 'POST', 'PUT', 'PATCH'].includes(request.method)) {
      throw new ApiError('Method not allowed.', 405)
    }
    if (request.method !== 'GET') requireSameOrigin(request)

    if (request.method === 'POST') {
      const body = await readJson(request)
      if (body.action === 'challenge') return await createChallenge(body)
      if (body.action === 'login') return await createSession(body, request)
      if (body.action === 'logout') {
        return jsonResponse({ authenticated: false }, 200, {
          'Set-Cookie': clearSessionCookie(request),
        })
      }
      if (body.action !== 'invite') {
        throw new ApiError('Unknown profile action.', 400)
      }
      const session = await readSession(request)
      if (!session) throw new ApiError('Sign in before managing your profile.', 401)
      return await createFamilyRequest(session, body)
    }

    const session = await readSession(request)
    if (!session) throw new ApiError('Sign in before managing your profile.', 401)

    if (request.method === 'GET') {
      if (action === 'profile') return await readProfile(session)
      if (action === 'search') return await searchProfiles(session, url.searchParams.get('q') ?? '')
      if (action === 'family') return await readFamilyData(session)
    }
    if (request.method === 'PUT' && action === 'profile') {
      return await saveProfile(session, await readJson(request))
    }
    if (request.method === 'PATCH' && action === 'invite') {
      return await respondToFamilyRequest(session, await readJson(request))
    }
    throw new ApiError('Unknown profile action.', 404)
  } catch (error) {
    if (error instanceof ApiError) return jsonResponse({ error: error.message }, error.status)
    console.error('Unexpected FamPay profile API error.', {
      name: error instanceof Error ? error.name : 'UnknownError',
    })
    return jsonResponse({ error: 'The profile service is temporarily unavailable.' }, 500)
  }
}

export default handleProfileRequest
