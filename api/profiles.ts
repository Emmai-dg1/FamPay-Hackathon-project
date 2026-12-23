import {
  ApiError,
  authenticateRequest,
  getDatabase,
  jsonResponse,
  readJsonBody,
  requireDisplayName,
  requireHandle,
  withApiErrors,
} from './_lib/socialApi.ts'

export const config = { runtime: 'edge' }

async function handleProfilesRequest(request: Request): Promise<Response> {
  if (request.method === 'GET') {
    const handle = requireHandle(new URL(request.url).searchParams.get('handle'))
    const sql = getDatabase()
    const rows = await sql`
      SELECT handle, display_name, public_key
      FROM profiles
      WHERE LOWER(handle) = ${handle}
      LIMIT 1
    `
    const profile = rows[0]
    if (!profile) throw new ApiError('Profile not found.', 404)
    return jsonResponse({
      profile: {
        handle: String(profile.handle),
        display_name: String(profile.display_name),
        public_key: String(profile.public_key),
      },
    })
  }

  if (request.method !== 'POST') {
    throw new ApiError('Method not allowed.', 405)
  }

  const { bytes, value } = await readJsonBody(request)
  const { publicKey, sql } = await authenticateRequest(request, bytes)
  if (typeof value.public_key !== 'string' || value.public_key !== publicKey) {
    throw new ApiError('The signed public key must match public_key.', 403)
  }
  const handle = requireHandle(value.handle)
  const displayName = requireDisplayName(value.display_name)
  const inserted = await sql`
    INSERT INTO profiles (wallet_id, handle, display_name, public_key)
    VALUES (${publicKey}, ${handle}, ${displayName}, ${publicKey})
    ON CONFLICT DO NOTHING
    RETURNING handle, display_name, public_key
  `
  const profile = inserted[0]
  if (!profile) {
    throw new ApiError('That handle or public key is already registered.', 409)
  }
  return jsonResponse({
    profile: {
      handle: String(profile.handle),
      display_name: String(profile.display_name),
      public_key: String(profile.public_key),
    },
  }, 201)
}

export default function profiles(request: Request): Promise<Response> {
  return withApiErrors('profiles', () => handleProfilesRequest(request))
}
