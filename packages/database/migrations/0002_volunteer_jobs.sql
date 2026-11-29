BEGIN;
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
COMMIT;
