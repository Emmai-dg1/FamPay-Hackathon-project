CREATE TABLE IF NOT EXISTS profiles (
  wallet_id TEXT PRIMARY KEY,
  display_name VARCHAR(80) NOT NULL,
  phone_ciphertext TEXT,
  email_ciphertext TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS profiles_display_name_search
  ON profiles (LOWER(display_name));

CREATE TABLE IF NOT EXISTS auth_challenges (
  id UUID PRIMARY KEY,
  wallet_id TEXT NOT NULL,
  signer_address TEXT NOT NULL,
  message TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS auth_challenges_wallet_created
  ON auth_challenges (wallet_id, created_at DESC);

CREATE TABLE IF NOT EXISTS family_requests (
  id UUID PRIMARY KEY,
  requester_wallet_id TEXT NOT NULL REFERENCES profiles(wallet_id) ON DELETE CASCADE,
  recipient_wallet_id TEXT NOT NULL REFERENCES profiles(wallet_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_wallet_id <> recipient_wallet_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS family_requests_one_pending_pair
  ON family_requests (
    LEAST(requester_wallet_id, recipient_wallet_id),
    GREATEST(requester_wallet_id, recipient_wallet_id)
  )
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS family_requests_recipient_status
  ON family_requests (recipient_wallet_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS family_requests_requester_status
  ON family_requests (requester_wallet_id, status, created_at DESC);
