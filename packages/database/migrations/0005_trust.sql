BEGIN;
-- Collector trust (docs/collector-trust.md). Credibility is computed from the
-- spot-check record and never shown to volunteers; these tables hold roles,
-- bans, flags, disputes and the tamper-evident moderation log.

-- Moderators review flags and disputes; admins also grant roles.
CREATE TABLE account_roles (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('moderator', 'admin')),
  granted_at timestamptz NOT NULL DEFAULT now()
);

-- A banned account's and device's results never count again.
CREATE TABLE account_bans (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 500),
  banned_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE volunteer_devices ADD COLUMN banned_at timestamptz;

-- Verify runs may check a published report (scan already finished) or a
-- visitor-published one (a re-check, whose disagreement becomes a dispute).
ALTER TABLE volunteer_jobs DROP CONSTRAINT volunteer_jobs_kind_check;
ALTER TABLE volunteer_jobs ADD CONSTRAINT volunteer_jobs_kind_check
  CHECK (kind IN ('blocked', 'verify', 'recheck'));
ALTER TABLE volunteer_jobs DROP CONSTRAINT volunteer_jobs_check;
ALTER TABLE volunteer_jobs ADD CONSTRAINT volunteer_jobs_check
  CHECK ((kind = 'blocked') = (scan_id IS NULL));
-- Points actually paid for the job (blocked 25, verify and recheck 10).
ALTER TABLE volunteer_jobs ADD COLUMN points integer NOT NULL DEFAULT 0;

-- "Report a problem" on a report page. The reporter's stake is held until a
-- moderator decides: upheld returns it with a reward, rejected keeps it.
CREATE TABLE report_flags (
  id uuid PRIMARY KEY,
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  domain text NOT NULL REFERENCES domains(name),
  -- Signed-in reporters hold a stake; anonymous ones are known only by a keyed
  -- hash of their network range.
  user_id text REFERENCES "user"(id) ON DELETE CASCADE,
  network_hash text CHECK (user_id IS NOT NULL OR network_hash IS NOT NULL),
  reason text NOT NULL CHECK (reason IN ('score_wrong', 'behaves_differently', 'other')),
  note text CHECK (char_length(note) <= 1000),
  stake integer NOT NULL DEFAULT 0 CHECK (stake >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'upheld', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by text REFERENCES "user"(id) ON DELETE SET NULL,
  UNIQUE (scan_id, user_id)
);
CREATE INDEX report_flags_open ON report_flags (status, created_at) WHERE status = 'open';
CREATE UNIQUE INDEX report_flags_anonymous ON report_flags (scan_id, network_hash) WHERE user_id IS NULL;

-- A published report whose re-checks disagree, awaiting a moderator.
CREATE TABLE report_disputes (
  scan_id uuid PRIMARY KEY REFERENCES scans(id) ON DELETE CASCADE,
  domain text NOT NULL REFERENCES domains(name),
  opened_at timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL,
  resolved_at timestamptz,
  outcome text CHECK (outcome IN ('confirmed', 'withdrawn', 'rechecking'))
);
-- Withdrawn by a moderator: no longer published.
ALTER TABLE scans ADD COLUMN withdrawn_at timestamptz;

-- Every moderation decision, hash-chained so it can't be rewritten unseen:
-- hash = sha256(previous hash || canonical entry).
CREATE TABLE moderation_log (
  seq bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor text REFERENCES "user"(id) ON DELETE SET NULL,
  action text NOT NULL,
  target text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  previous_hash text NOT NULL CHECK (previous_hash ~ '^[a-f0-9]{64}$'),
  hash text NOT NULL UNIQUE CHECK (hash ~ '^[a-f0-9]{64}$')
);
-- Site icons are fetched from each site on demand, never kept in reports.
UPDATE scans SET report = report - 'favicon' WHERE report ? 'favicon';

COMMIT;
