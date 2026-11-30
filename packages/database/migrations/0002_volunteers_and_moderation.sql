BEGIN;
-- Volunteer work mode, collector trust, moderation and scanner self-reports.

-- Work mode: a signed-in extension user's browser takes jobs from the same
-- scan queue as the worker. A "blocked" job measures a site that turned the
-- worker away (published once two people agree); a "verify" job measures a
-- site the worker is scanning anyway and is checked against its result.
-- Points are paid only for results that a second collector confirmed.
CREATE TABLE volunteer_jobs (
  id uuid PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  domain text NOT NULL REFERENCES domains(name),
  kind text NOT NULL CHECK (kind IN ('blocked', 'verify')),
  -- The worker scan a verify job is compared with.
  scan_id uuid REFERENCES scans(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  upload_id uuid UNIQUE REFERENCES browser_scan_uploads(id) ON DELETE SET NULL,
  completed_at timestamptz,
  outcome text CHECK (outcome IN ('pending', 'accepted', 'disagreed', 'unconfirmed')),
  CHECK ((kind = 'verify') = (scan_id IS NOT NULL)),
  CHECK ((completed_at IS NULL) = (outcome IS NULL))
);
CREATE INDEX volunteer_jobs_account ON volunteer_jobs (user_id, created_at DESC);
CREATE INDEX volunteer_jobs_open ON volunteer_jobs (domain, expires_at) WHERE completed_at IS NULL;
CREATE INDEX volunteer_jobs_scan ON volunteer_jobs (scan_id) WHERE outcome = 'pending';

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

-- Telling collectors apart. A confirmation must come from another account,
-- another browser install (device) and another network. The network is
-- stored only as a keyed hash of its /24 (IPv4) or /48 (IPv6) range.
ALTER TABLE volunteer_jobs ADD COLUMN network_hash text
  CHECK (network_hash ~ '^[a-f0-9]{64}$');
ALTER TABLE browser_scan_uploads
  ADD COLUMN device_id uuid REFERENCES volunteer_devices(id) ON DELETE SET NULL,
  ADD COLUMN network_hash text CHECK (network_hash ~ '^[a-f0-9]{64}$'),
  -- From a device that kept disagreeing with the worker: kept, never counted.
  ADD COLUMN ignored boolean NOT NULL DEFAULT false;
-- Set when a device's results keep disagreeing with the worker's own scans.
ALTER TABLE volunteer_devices ADD COLUMN untrusted_at timestamptz;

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
  -- Reporting needs an account: the stake is what keeps reports honest, and a
  -- network range is no barrier to residential proxies.
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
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

-- Internal reports the scanner files about itself, for example a consent
-- banner it saw but could not operate. Only staff see them. One open problem
-- per domain and kind; repeats count up instead of piling up.
CREATE TABLE scan_problems (
  id uuid PRIMARY KEY,
  scan_id uuid REFERENCES scans(id) ON DELETE SET NULL,
  domain text NOT NULL REFERENCES domains(name),
  kind text NOT NULL CHECK (kind IN ('consent_control_missed', 'consent_choice_failed')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fixed', 'dismissed')),
  occurrences integer NOT NULL DEFAULT 1 CHECK (occurrences > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by text REFERENCES "user"(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX scan_problems_open ON scan_problems (domain, kind) WHERE status = 'open';

-- Developer API pricing: basic and full report reads, and live requests that
-- reuse a scan finished within the hour at a lower price. The paid "saved
-- report" is gone; a read with an Idempotency-Key still replays for free.
ALTER TABLE point_api_operations DROP CONSTRAINT point_api_operations_kind_check;
ALTER TABLE point_api_operations ADD CONSTRAINT point_api_operations_kind_check
  CHECK (kind IN ('report_read', 'report_full', 'live_cached', 'scan'));

-- Insights: one row per site with the figures and tags of its latest
-- published scan, so cross-site statistics and tag filters ("provider:
-- hotjar.com" and "country:de") don't parse every report on each request.
CREATE TABLE site_facts (
  domain text PRIMARY KEY REFERENCES domains(name) ON DELETE CASCADE,
  scan_id uuid NOT NULL REFERENCES scans(id) ON DELETE CASCADE,
  scanned_at timestamptz NOT NULL,
  score integer CHECK (score BETWEEN 0 AND 100),
  grade text NOT NULL,
  facts jsonb NOT NULL,
  tags text[] NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX site_facts_tags ON site_facts USING gin (tags);
-- The company behind each vendor name the inventory analyst gives
-- ("Google Tag Manager" -> "Google"), so the insights group products.
CREATE TABLE vendor_companies (
  vendor text PRIMARY KEY CHECK (length(vendor) BETWEEN 1 AND 200),
  company text NOT NULL CHECK (length(company) BETWEEN 1 AND 100),
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- One row per running worker, refreshed every minute: whether it can scan
-- (no AI key pauses scanning), so the site can say scans are paused.
CREATE TABLE worker_heartbeats (
  worker text PRIMARY KEY CHECK (length(worker) BETWEEN 1 AND 200),
  scanning boolean NOT NULL,
  reason text CHECK (reason IS NULL OR length(reason) <= 100),
  seen_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
