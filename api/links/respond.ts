import {
  ApiError,
  authenticateRequest,
  jsonResponse,
  readJsonBody,
  requireLabel,
  withApiErrors,
} from '../_lib/socialApi.ts'

export const config = { runtime: 'edge' }

async function handleLinkResponse(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    throw new ApiError('Method not allowed.', 405)
  }

  const { bytes, value } = await readJsonBody(request)
  const { publicKey, sql } = await authenticateRequest(request, bytes)
  if (
    typeof value.request_id !== 'string' ||
    !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value.request_id)
  ) {
    throw new ApiError('A valid request_id is required.', 400)
  }
  if (value.status !== 'accepted' && value.status !== 'declined') {
    throw new ApiError('status must be accepted or declined.', 400)
  }
  const addresseeLabel = requireLabel(value.addressee_label)
  const updated = await sql`
    UPDATE family_links
    SET status = ${value.status},
        addressee_label = ${addresseeLabel},
        updated_at = NOW()
    WHERE id = ${value.request_id}
      AND addressee_key = ${publicKey}
      AND status = 'pending'
    RETURNING id::text AS id, status, addressee_label, updated_at::text AS updated_at
  `
  const link = updated[0]
  if (!link) {
    throw new ApiError('This request is unavailable or has already been answered.', 404)
  }
  return jsonResponse({
    link: {
      id: String(link.id),
      status: String(link.status),
      addressee_label: String(link.addressee_label),
      updated_at: String(link.updated_at),
    },
  })
}

export default function respond(request: Request): Promise<Response> {
  return withApiErrors('links response', () => handleLinkResponse(request))
}
