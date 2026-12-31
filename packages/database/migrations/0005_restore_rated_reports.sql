BEGIN;
-- From 27 December 2026 the AI provider refused every request, so rescans were
-- published without the inventory a score needs. Take those off the site where
-- an earlier report has one; the scans stay on record.
UPDATE scans s SET state = 'withdrawn', withdrawn_at = now()
WHERE s.requested_at >= '2026-12-27T00:00:00Z'
  AND s.state IN ('completed', 'partially_completed')
  AND s.report->'demo' = 'false'::jsonb
  AND s.report->'storageInventory' IS NULL
  AND EXISTS (
    SELECT 1 FROM scans p
    WHERE p.domain = s.domain
      AND p.requested_at < s.requested_at
      AND p.state IN ('completed', 'partially_completed')
      AND p.report->'demo' = 'false'::jsonb
      AND p.report->'storageInventory' IS NOT NULL
  );
COMMIT;
