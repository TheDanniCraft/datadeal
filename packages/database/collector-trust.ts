import { createHash } from "node:crypto";
import type { TransactionSql } from "postgres";

/**
 * Collector trust (docs/collector-trust.md). Credibility comes from each
 * device's record on spot checks: verify runs the worker measured itself.
 * It is never shown to volunteers.
 */

/** Combined credibility agreeing results need before a report publishes. */
export const publishThreshold = 0.95;
/** Points for a confirmed blocked-site scan, and for a verify run or re-check. */
export const blockedScanPoints = 25;
export const checkRunPoints = 5;
/** Highest score for a report measured only in visitors' browsers (top of Good). */
export const visitorOnlyMaxScore = 89;
/** Credibility of a collector with no spot-check record yet. */
export const newcomerCredibility = 0.05;

/**
 * Smoothed spot-check pass rate, held low until ten checks are passed.
 * Banned, or more failures than passes after two: zero.
 */
export function credibilityFrom(passed: number, failed: number) {
  if (failed >= 2 && failed > passed) return 0;
  return (
    ((passed + 1) / (passed + failed + 2)) *
    Math.max(0.1, Math.min(1, passed / 10))
  );
}

/** A device's credibility; without a device, the account's best one. */
export async function collectorCredibility(
  tx: TransactionSql,
  userId: string,
  deviceId: string | null,
) {
  const [banned] =
    await tx`select 1 from account_bans where user_id = ${userId}`;
  if (banned) return 0;
  const rows = await tx<
    { banned: boolean; untrusted: boolean; passed: number; failed: number }[]
  >`
    select d.banned_at is not null as banned, d.untrusted_at is not null as untrusted,
      count(v.*) filter (where v.outcome = 'accepted')::int as passed,
      count(v.*) filter (where v.outcome = 'disagreed')::int as failed
    from volunteer_devices d
    left join volunteer_jobs v on v.device_id = d.id and v.kind = 'verify'
    where d.user_id = ${userId}
      and (${deviceId}::uuid is null or d.id = ${deviceId}::uuid)
    group by d.id`;
  if (!rows.length) return deviceId ? 0 : newcomerCredibility;
  return Math.max(
    ...rows.map((row) =>
      row.banned || row.untrusted ? 0 : credibilityFrom(row.passed, row.failed),
    ),
  );
}

/** 1 − ∏(1 − cᵢ): how sure agreeing independent results make us. */
export function combinedCredibility(values: number[]) {
  return 1 - values.reduce((rest, value) => rest * (1 - value), 1);
}

/** Appends to the hash-chained moderation log. */
export async function logModeration(
  tx: TransactionSql,
  entry: {
    actor: string | null;
    action: string;
    target: string;
    details?: Record<string, unknown>;
  },
) {
  await tx`select pg_advisory_xact_lock(hashtextextended('moderation-log', 0))`;
  const [last] = await tx<{ hash: string }[]>`
    select hash from moderation_log order by seq desc limit 1`;
  const previous = last?.hash ?? "0".repeat(64);
  const at = new Date().toISOString();
  const details = entry.details ?? {};
  const hash = createHash("sha256")
    .update(
      previous +
        JSON.stringify([at, entry.actor, entry.action, entry.target, details]),
    )
    .digest("hex");
  await tx`insert into moderation_log(at, actor, action, target, details, previous_hash, hash)
    values(${at}, ${entry.actor}, ${entry.action}, ${entry.target},
      ${JSON.stringify(details)}::text::jsonb, ${previous}, ${hash})`;
  return hash;
}
