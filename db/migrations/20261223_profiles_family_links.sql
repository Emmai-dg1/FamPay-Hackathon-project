ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS handle TEXT,
  ADD COLUMN IF NOT EXISTS public_key TEXT;

UPDATE profiles
SET id = gen_random_uuid()
WHERE id IS NULL;

ALTER TABLE profiles
  ALTER COLUMN id SET DEFAULT gen_random_uuid(),
  ALTER COLUMN id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_id_unique
  ON profiles (id);

ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_handle_format_check;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_handle_format_check
  CHECK (handle IS NULL OR (handle = LOWER(handle) AND handle ~ '^[a-z0-9_]{3,20}$'));

CREATE UNIQUE INDEX IF NOT EXISTS profiles_handle_unique
  ON profiles (LOWER(handle));

CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_key_unique
  ON profiles (public_key);

CREATE TABLE IF NOT EXISTS family_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_key TEXT NOT NULL REFERENCES profiles(public_key) ON DELETE CASCADE,
  addressee_key TEXT NOT NULL REFERENCES profiles(public_key) ON DELETE CASCADE,
  requester_label VARCHAR(40) NOT NULL,
  addressee_label VARCHAR(40),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_key <> addressee_key),
  CHECK (length(trim(requester_label)) BETWEEN 1 AND 40),
  CHECK (addressee_label IS NULL OR length(trim(addressee_label)) BETWEEN 1 AND 40)
);

CREATE UNIQUE INDEX IF NOT EXISTS family_links_unique_pair
  ON family_links (
    LEAST(requester_key, addressee_key),
    GREATEST(requester_key, addressee_key)
  );

CREATE INDEX IF NOT EXISTS family_links_requester_updated
  ON family_links (requester_key, updated_at DESC);

CREATE INDEX IF NOT EXISTS family_links_addressee_updated
  ON family_links (addressee_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS api_signature_replays (
  signature_hash TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS api_signature_replays_created
  ON api_signature_replays (created_at);
