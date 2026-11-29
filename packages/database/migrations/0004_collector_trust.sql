BEGIN;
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
COMMIT;
