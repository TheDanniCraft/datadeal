BEGIN;
-- A guest can pay for a scan with one rewarded ad. The offer belongs to a
-- domain and a browser; scan_id stays empty until the earned scan is queued.
ALTER TABLE report_reward_offers ADD COLUMN host text;
ALTER TABLE report_reward_offers
  DROP CONSTRAINT report_reward_offer_scan,
  DROP CONSTRAINT report_reward_offers_check,
  DROP CONSTRAINT report_reward_offers_offer_check,
  DROP CONSTRAINT report_reward_offers_state_check,
  ADD CONSTRAINT report_reward_offer_scan CHECK (
    scan_id IS NOT NULL
    OR (offer = 'flight' AND user_id IS NOT NULL)
    OR offer = 'scan'
  ),
  ADD CONSTRAINT report_reward_offer_host CHECK ((offer = 'scan') = (host IS NOT NULL)),
  ADD CONSTRAINT report_reward_offers_check CHECK (
    offer IN ('unlock', 'choice', 'scan') OR user_id IS NOT NULL
  ),
  ADD CONSTRAINT report_reward_offers_offer_check CHECK (
    offer IN ('unlock', 'points', 'flight', 'choice', 'scan')
  ),
  ADD CONSTRAINT report_reward_offers_state_check CHECK (
    state IN ('pending', 'choose', 'ready', 'flying', 'banked', 'missed', 'points', 'unlocked', 'scanned')
  );
CREATE INDEX report_reward_guest_scans
  ON report_reward_offers (browser_hash, host) WHERE offer = 'scan';
COMMIT;
