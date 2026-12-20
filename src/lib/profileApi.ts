import { Keypair } from '@stellar/stellar-sdk'

const PROFILE_API_URL = '/api/profile'

export interface Profile {
  displayName: string
  phone: string
  email: string
}

export interface FamilyProfile {
  walletId: string
  displayName: string
}

export interface FamilyRequest {
  id: string
  createdAt: string
  walletId: string
  displayName: string
}

export interface FamilyData {
  incoming: FamilyRequest[]
  outgoing: FamilyRequest[]
  family: FamilyProfile[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function request(
  action: string,
  init: RequestInit = {},
  queryParams: Record<string, string> = {},
): Promise<unknown> {
  const params = new URLSearchParams({ action, ...queryParams })
  const response = await fetch(`${PROFILE_API_URL}?${params.toString()}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })

  let result: unknown
  try {
    result = await response.json()
  } catch {
    throw new Error('The profile service returned an unreadable response.')
  }
  if (!response.ok) {
    const message = isRecord(result) && typeof result.error === 'string'
      ? result.error
      : 'The profile service is temporarily unavailable.'
    throw new Error(message)
  }
  return result
}

function requireRecord(value: unknown, message: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(message)
  return value
}

function parseProfile(value: unknown): Profile | null {
  if (value === null) return null
  const profile = requireRecord(value, 'The profile service returned invalid profile data.')
  if (
    typeof profile.displayName !== 'string' ||
    typeof profile.phone !== 'string' ||
    typeof profile.email !== 'string'
  ) {
    throw new Error('The profile service returned invalid profile data.')
  }
  return {
    displayName: profile.displayName,
    phone: profile.phone,
    email: profile.email,
  }
}

function parseFamilyProfile(value: unknown): FamilyProfile {
  const profile = requireRecord(value, 'The profile service returned invalid family data.')
  if (typeof profile.walletId !== 'string' || typeof profile.displayName !== 'string') {
    throw new Error('The profile service returned invalid family data.')
  }
  return { walletId: profile.walletId, displayName: profile.displayName }
}

function parseFamilyRequest(value: unknown): FamilyRequest {
  const request = requireRecord(value, 'The profile service returned invalid family requests.')
  if (
    typeof request.id !== 'string' ||
    typeof request.createdAt !== 'string' ||
    typeof request.walletId !== 'string' ||
    typeof request.displayName !== 'string'
  ) {
    throw new Error('The profile service returned invalid family requests.')
  }
  return {
    id: request.id,
    createdAt: request.createdAt,
    walletId: request.walletId,
    displayName: request.displayName,
  }
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

export async function authenticateProfileSession(input: {
  contractId: string
  signerAddress: string
  secretKey: string
}): Promise<void> {
  const keypair = Keypair.fromSecret(input.secretKey)
  const challengeResult = requireRecord(
    await request('auth', {
      method: 'POST',
      body: JSON.stringify({
        action: 'challenge',
        walletId: input.contractId,
        signerAddress: input.signerAddress,
      }),
    }),
    'The profile service returned an invalid sign-in challenge.',
  )
  if (
    typeof challengeResult.challengeId !== 'string' ||
    typeof challengeResult.message !== 'string'
  ) {
    throw new Error('The profile service returned an invalid sign-in challenge.')
  }

  const signature = encodeBase64Url(
    keypair.sign(new TextEncoder().encode(challengeResult.message)),
  )
  await request('auth', {
    method: 'POST',
    body: JSON.stringify({
      action: 'login',
      challengeId: challengeResult.challengeId,
      signature,
    }),
  })
}

export async function logoutProfileSession(): Promise<void> {
  await request('auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'logout' }),
  })
}

export async function getProfile(): Promise<Profile | null> {
  const result = requireRecord(await request('profile'), 'The profile service returned invalid data.')
  return parseProfile(result.profile)
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const result = requireRecord(
    await request('profile', { method: 'PUT', body: JSON.stringify(profile) }),
    'The profile service returned invalid data.',
  )
  const saved = parseProfile(result.profile)
  if (!saved) throw new Error('The profile service did not save your profile.')
  return saved
}

export async function searchFamilyProfiles(query: string): Promise<FamilyProfile[]> {
  const result = requireRecord(
    await request('search', {}, { q: query }),
    'The profile service returned invalid search results.',
  )
  if (!Array.isArray(result.users)) {
    throw new Error('The profile service returned invalid search results.')
  }
  return result.users.map(parseFamilyProfile)
}

export async function getFamilyData(): Promise<FamilyData> {
  const result = requireRecord(
    await request('family'),
    'The profile service returned invalid family data.',
  )
  if (
    !Array.isArray(result.incoming) ||
    !Array.isArray(result.outgoing) ||
    !Array.isArray(result.family)
  ) {
    throw new Error('The profile service returned invalid family data.')
  }
  return {
    incoming: result.incoming.map(parseFamilyRequest),
    outgoing: result.outgoing.map(parseFamilyRequest),
    family: result.family.map(parseFamilyProfile),
  }
}

export async function createFamilyRequest(recipientWalletId: string): Promise<void> {
  await request('invite', {
    method: 'POST',
    body: JSON.stringify({ action: 'invite', recipientWalletId }),
  })
}

export async function respondToFamilyRequest(
  requestId: string,
  status: 'accepted' | 'declined',
): Promise<void> {
  await request('invite', {
    method: 'PATCH',
    body: JSON.stringify({ requestId, status }),
  })
}
