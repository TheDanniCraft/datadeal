BEGIN;
-- A browser running work mode in the background. The extension holds the
-- token; only its SHA-256 hash is stored. Stopping work mode revokes it.
CREATE TABLE volunteer_devices (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token_hash text UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  CHECK ((revoked_at IS NULL) = (token_hash IS NOT NULL))
);
CREATE INDEX volunteer_devices_account ON volunteer_devices (user_id, created_at DESC);
-- Which browser measured a job, for telling collectors apart.
ALTER TABLE volunteer_jobs ADD COLUMN device_id uuid REFERENCES volunteer_devices(id) ON DELETE SET NULL;
COMMIT;
