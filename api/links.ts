import {
  ApiError,
  authenticateRequest,
  jsonResponse,
  readJsonBody,
  requireHandle,
  requireLabel,
  withApiErrors,
} from './_lib/socialApi.ts'

export const config = { runtime: 'edge' }

async function handleLinksRequest(request: Request): Promise<Response> {
  if (request.method === 'GET') {
    const body = new Uint8Array(await request.arrayBuffer())
    const { publicKey, sql } = await authenticateRequest(request, body)
    const rows = await sql`
      SELECT
        l.id::text AS id,
        l.requester_key,
        l.addressee_key,
        l.requester_label,
        l.addressee_label,
        l.status,
        l.created_at::text AS created_at,
        l.updated_at::text AS updated_at,
        requester.handle AS requester_handle,
        requester.display_name AS requester_display_name,
        addressee.handle AS addressee_handle,
        addressee.display_name AS addressee_display_name
      FROM family_links l
      JOIN profiles requester ON requester.public_key = l.requester_key
      JOIN profiles addressee ON addressee.public_key = l.addressee_key
      WHERE l.requester_key = ${publicKey} OR l.addressee_key = ${publicKey}
      ORDER BY l.updated_at DESC, l.id
    `
    return jsonResponse({
      links: rows.map((row) => ({
        id: String(row.id),
        requester_key: String(row.requester_key),
        addressee_key: String(row.addressee_key),
        requester_label: String(row.requester_label),
        addressee_label: row.addressee_label === null ? null : String(row.addressee_label),
        status: String(row.status),
        created_at: String(row.created_at),
        updated_at: String(row.updated_at),
        requester: {
          handle: String(row.requester_handle),
          display_name: String(row.requester_display_name),
        },
        addressee: {
          handle: String(row.addressee_handle),
          display_name: String(row.addressee_display_name),
        },
      })),
    })
  }

  if (request.method !== 'POST') {
    throw new ApiError('Method not allowed.', 405)
  }

  const { bytes, value } = await readJsonBody(request)
  const { publicKey, sql } = await authenticateRequest(request, bytes)
  const handle = requireHandle(value.handle)
  const requesterLabel = requireLabel(value.requester_label)

  const requesters = await sql`
    SELECT public_key
    FROM profiles
    WHERE public_key = ${publicKey}
    LIMIT 1
  `
  if (requesters.length !== 1) {
    throw new ApiError('Create a profile before sending a link request.', 409)
  }
  const addressees = await sql`
    SELECT public_key
    FROM profiles
    WHERE LOWER(handle) = ${handle}
    LIMIT 1
  `
  if (addressees.length !== 1) {
    throw new ApiError('No profile exists for that handle.', 404)
  }
  const addresseeKey = String(addressees[0].public_key)
  if (addresseeKey === publicKey) {
    throw new ApiError('You cannot send a link request to yourself.', 400)
  }

  const inserted = await sql`
    INSERT INTO family_links (requester_key, addressee_key, requester_label, status)
    VALUES (${publicKey}, ${addresseeKey}, ${requesterLabel}, 'pending')
    ON CONFLICT DO NOTHING
    RETURNING id::text AS id, status, created_at::text AS created_at
  `
  const link = inserted[0]
  if (!link) {
    throw new ApiError('A link already exists between these profiles.', 409)
  }
  return jsonResponse({
    link: {
      id: String(link.id),
      status: String(link.status),
      requester_label: requesterLabel,
      addressee_label: null,
      created_at: String(link.created_at),
    },
  }, 201)
}

export default function links(request: Request): Promise<Response> {
  return withApiErrors('links', () => handleLinksRequest(request))
}
