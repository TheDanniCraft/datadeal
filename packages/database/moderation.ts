import { randomUUID } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import { applyReportPoints } from "./report-points";
import {
  blockedScanPoints,
  collectorCredibility,
  logModeration,
} from "./collector-trust";

export type Role = "moderator" | "admin";
export type FlagReason = "score_wrong" | "behaves_differently" | "other";

/** Most a reporter puts at stake on one flag. */
export const flagStake = 25;
/** Anonymous problem reports a network may send per day. */
export const anonymousFlagsPerDay = 5;
/** Open flags on one report that send it to a re-check without a moderator. */
export const flagsForRecheck = 3;

/** Takes up to `points` from an account, never below zero. */
async function takePoints(
  tx: TransactionSql,
  userId: string,
  points: number,
  operation: string,
  referenceId: string,
) {
  const [account] = await tx<{ balance: number }[]>`
    select balance from report_point_accounts where user_id = ${userId}`;
  const amount = Math.min(points, account?.balance ?? 0);
  if (amount > 0)
    await applyReportPoints(tx, {
      userId,
      delta: -amount,
      operation,
      referenceId,
    });
  return amount;
}

/** Opens (or reopens) a dispute that puts a report in the moderation queue. */
async function openDispute(
  tx: TransactionSql,
  scanId: string,
  domain: string,
  reason: string,
) {
  await tx`insert into report_disputes(scan_id, domain, reason)
    values(${scanId}, ${domain}, ${reason})
    on conflict (scan_id) do update set resolved_at = null, outcome = null,
      reason = excluded.reason, opened_at = now()
    where report_disputes.resolved_at is not null`;
}

/**
 * Backtracking after a ban: the collector's results stop counting, the points
 * they earned are taken back, and every report they helped publish goes back
 * to the moderation queue for re-checks.
 */
async function backtrack(
  tx: TransactionSql,
  where: { userId?: string; deviceId?: string },
) {
  const uploads = await tx<
    { id: string; user_id: string; scan_id: string | null; domain: string }[]
  >`
    update browser_scan_uploads set ignored = true
    where (${where.userId ?? null}::text is not null and user_id = ${where.userId ?? null}::text)
       or (${where.deviceId ?? null}::uuid is not null and device_id = ${where.deviceId ?? null}::uuid)
    returning id, user_id, scan_id, domain`;
  for (const upload of uploads) {
    const [paid] = await tx<{ delta: number }[]>`
      select delta from report_point_ledger
      where operation = 'volunteer_scan' and reference_id = ${upload.id}`;
    if (paid && paid.delta > 0)
      await takePoints(
        tx,
        upload.user_id,
        paid.delta,
        "volunteer_scan_reversal",
        upload.id,
      );
    if (upload.scan_id)
      await openDispute(
        tx,
        upload.scan_id,
        upload.domain,
        "A collector who helped publish it was banned",
      );
  }
  return uploads.length;
}

export function moderationStorage(sql: Sql) {
  return {
    async accountRole(userId: string): Promise<Role | null> {
      const [row] = await sql<{ role: Role }[]>`
        select role from account_roles where user_id = ${userId}`;
      return row?.role ?? null;
    },

    /** Grants or removes a role. Only admins call this. */
    async setAccountRole(actor: string, userId: string, role: Role | null) {
      return sql.begin(async (tx) => {
        if (role)
          await tx`insert into account_roles(user_id, role) values(${userId}, ${role})
            on conflict (user_id) do update set role = excluded.role, granted_at = now()`;
        else await tx`delete from account_roles where user_id = ${userId}`;
        await logModeration(tx, {
          actor,
          action: role ? "grant_role" : "remove_role",
          target: "user:" + userId,
          details: { role },
        });
      });
    },

    /**
     * "Report a problem" on a report. The reporter puts up to `flagStake`
     * points at stake until a moderator decides. Enough independent flags, or
     * one from a moderator or a well-trusted collector, send the report to
     * re-checks and the moderation queue at once.
     */
    async flagReport(
      reporter: { userId: string } | { networkHash: string },
      scanId: string,
      reason: FlagReason,
      note: string | null,
      stakePoints: boolean,
    ) {
      const userId = "userId" in reporter ? reporter.userId : null;
      const networkHash =
        "networkHash" in reporter ? reporter.networkHash : null;
      return sql.begin(async (tx) => {
        const [scan] = await tx<{ domain: string }[]>`
          select domain from scans where id = ${scanId}
            and state in ('completed', 'partially_completed')`;
        if (!scan) return { status: "not_found" as const };
        if (!userId) {
          // Anonymous: no points to hold, so one per network and report, and a
          // few a day per network.
          const [{ recent }] = await tx<{ recent: number }[]>`
            select count(*)::int as recent from report_flags
            where user_id is null and network_hash = ${networkHash}
              and created_at > now() - interval '1 day'`;
          if (recent >= anonymousFlagsPerDay)
            return { status: "limited" as const };
        }
        const id = randomUUID();
        const inserted = userId
          ? await tx`
              insert into report_flags(id, scan_id, domain, user_id, reason, note)
              values(${id}, ${scanId}, ${scan.domain}, ${userId}, ${reason}, ${note})
              on conflict (scan_id, user_id) do nothing returning id`
          : await tx`
              insert into report_flags(id, scan_id, domain, network_hash, reason, note)
              values(${id}, ${scanId}, ${scan.domain}, ${networkHash}, ${reason}, ${note})
              on conflict (scan_id, network_hash) where user_id is null do nothing
              returning id`;
        if (!inserted.length) return { status: "duplicate" as const };
        const stake =
          userId && stakePoints
            ? await takePoints(tx, userId, flagStake, "report_flag_stake", id)
            : 0;
        if (stake)
          await tx`update report_flags set stake = ${stake} where id = ${id}`;
        const [{ open }] = await tx<{ open: number }[]>`
          select count(*)::int as open from report_flags
          where scan_id = ${scanId} and status = 'open'`;
        const [role] = userId
          ? await tx`select 1 from account_roles where user_id = ${userId}`
          : [];
        const trusted =
          userId && (await collectorCredibility(tx, userId, null)) >= 0.8;
        if (open >= flagsForRecheck || role || trusted)
          await openDispute(tx, scanId, scan.domain, "Reported by visitors");
        return { status: "flagged" as const, stake };
      });
    },

    /** Everything waiting for a moderator. */
    async moderationQueue() {
      const [flags, disputes, devices, pairs] = await Promise.all([
        sql<
          {
            id: string;
            scanId: string;
            domain: string;
            reason: FlagReason;
            note: string | null;
            stake: number;
            reporter: string;
            createdAt: string;
            openFlags: number;
          }[]
        >`select f.id, f.scan_id as "scanId", f.domain, f.reason, f.note, f.stake,
            coalesce(u.email, 'Anonymous') as reporter, f.created_at as "createdAt",
            (select count(*)::int from report_flags o
              where o.scan_id = f.scan_id and o.status = 'open') as "openFlags"
          from report_flags f left join "user" u on u.id = f.user_id
          where f.status = 'open' order by f.created_at limit 100`,
        sql<
          {
            scanId: string;
            domain: string;
            reason: string;
            openedAt: string;
            agreeing: number;
            disagreeing: number;
          }[]
        >`select d.scan_id as "scanId", d.domain, d.reason, d.opened_at as "openedAt",
            (select count(*)::int from volunteer_jobs v
              where v.scan_id = d.scan_id and v.outcome = 'accepted') as agreeing,
            (select count(*)::int from volunteer_jobs v
              where v.scan_id = d.scan_id and v.outcome = 'disagreed') as disagreeing
          from report_disputes d where d.resolved_at is null
          order by d.opened_at limit 100`,
        sql<
          {
            id: string;
            userId: string;
            email: string;
            passed: number;
            failed: number;
            untrusted: boolean;
            banned: boolean;
            lastSeenAt: string | null;
          }[]
        >`select d.id, d.user_id as "userId", u.email,
            count(v.*) filter (where v.outcome = 'accepted' and v.kind = 'verify')::int as passed,
            count(v.*) filter (where v.outcome = 'disagreed' and v.kind = 'verify')::int as failed,
            d.untrusted_at is not null as untrusted, d.banned_at is not null as banned,
            d.last_seen_at as "lastSeenAt"
          from volunteer_devices d join "user" u on u.id = d.user_id
          left join volunteer_jobs v on v.device_id = d.id
          group by d.id, u.email
          having count(v.*) filter (where v.outcome = 'disagreed' and v.kind = 'verify') > 0
            or d.untrusted_at is not null or d.banned_at is not null
          order by d.untrusted_at desc nulls last limit 100`,
        // The same two accounts confirming each other unusually often.
        sql<{ first: string; second: string; together: number }[]>`
          select ua.email as first, ub.email as second, count(*)::int as together
          from browser_scan_uploads a
          join browser_scan_uploads b on a.scan_id = b.scan_id and a.user_id < b.user_id
          join "user" ua on ua.id = a.user_id join "user" ub on ub.id = b.user_id
          where a.scan_id is not null and not a.ignored and not b.ignored
          group by ua.email, ub.email having count(*) >= 3
          order by together desc limit 50`,
      ]);
      return { flags, disputes, devices, pairs };
    },

    /**
     * A moderator's ruling on a flag. Upheld: the stake comes back with a
     * reward. Rejected: the stake is kept.
     */
    async decideFlag(actor: string, flagId: string, upheld: boolean) {
      return sql.begin(async (tx) => {
        const [flag] = await tx<{ user_id: string | null; stake: number }[]>`
          update report_flags set status = ${upheld ? "upheld" : "rejected"},
            decided_at = now(), decided_by = ${actor}
          where id = ${flagId} and status = 'open' returning user_id, stake`;
        if (!flag) return false;
        // Anonymous reports hold no points and earn none.
        if (upheld && flag.user_id) {
          if (flag.stake)
            await applyReportPoints(tx, {
              userId: flag.user_id,
              delta: flag.stake,
              operation: "report_flag_return",
              referenceId: flagId,
            });
          await applyReportPoints(tx, {
            userId: flag.user_id,
            delta: blockedScanPoints,
            operation: "report_flag_reward",
            referenceId: flagId,
          });
        }
        await logModeration(tx, {
          actor,
          action: upheld ? "uphold_flag" : "reject_flag",
          target: "flag:" + flagId,
        });
        return true;
      });
    },

    /** Takes a report off the site; it stays on record. */
    async withdrawReport(actor: string, scanId: string, reason: string) {
      return sql.begin(async (tx) => {
        const [scan] = await tx<{ domain: string }[]>`
          update scans set state = 'withdrawn', withdrawn_at = now()
          where id = ${scanId} and state in ('completed', 'partially_completed')
          returning domain`;
        if (!scan) return false;
        await tx`update report_disputes set resolved_at = now(), outcome = 'withdrawn'
          where scan_id = ${scanId}`;
        await logModeration(tx, {
          actor,
          action: "withdraw_report",
          target: "scan:" + scanId,
          details: { domain: scan.domain, reason },
        });
        return true;
      });
    },

    /** Closes a dispute: the report stands, or it goes on being re-checked. */
    async resolveDispute(
      actor: string,
      scanId: string,
      outcome: "confirmed" | "rechecking",
    ) {
      return sql.begin(async (tx) => {
        if (outcome === "confirmed")
          await tx`update report_disputes set resolved_at = now(), outcome = 'confirmed'
            where scan_id = ${scanId}`;
        await logModeration(tx, {
          actor,
          action:
            outcome === "confirmed" ? "confirm_report" : "keep_rechecking",
          target: "scan:" + scanId,
        });
      });
    },

    /** Bans an account (with all its devices) or one device, and backtracks. */
    async ban(
      actor: string,
      target: { userId: string } | { deviceId: string },
      reason: string,
    ) {
      return sql.begin(async (tx) => {
        let undone: number;
        if ("userId" in target) {
          await tx`insert into account_bans(user_id, reason) values(${target.userId}, ${reason})
            on conflict (user_id) do update set reason = excluded.reason`;
          await tx`update volunteer_devices set banned_at = now(), revoked_at = coalesce(revoked_at, now()),
              token_hash = null
            where user_id = ${target.userId} and banned_at is null`;
          undone = await backtrack(tx, { userId: target.userId });
        } else {
          await tx`update volunteer_devices set banned_at = now(), revoked_at = coalesce(revoked_at, now()),
              token_hash = null
            where id = ${target.deviceId}`;
          undone = await backtrack(tx, { deviceId: target.deviceId });
        }
        await logModeration(tx, {
          actor,
          action: "ban",
          target:
            "userId" in target
              ? "user:" + target.userId
              : "device:" + target.deviceId,
          details: { reason, undone },
        });
        return undone;
      });
    },

    /** Lifts a ban. Past results stay ignored. */
    async unban(actor: string, userId: string) {
      return sql.begin(async (tx) => {
        await tx`delete from account_bans where user_id = ${userId}`;
        await logModeration(tx, {
          actor,
          action: "unban",
          target: "user:" + userId,
        });
      });
    },

    /** Gives a device a fresh start (its spot-check record stays). */
    async resetDeviceTrust(actor: string, deviceId: string) {
      return sql.begin(async (tx) => {
        await tx`update volunteer_devices set untrusted_at = null where id = ${deviceId}`;
        await logModeration(tx, {
          actor,
          action: "reset_trust",
          target: "device:" + deviceId,
        });
      });
    },

    /** Notes a moderator-requested rescan in the log. */
    async logRescan(actor: string, domain: string, scanId: string | null) {
      return sql.begin((tx) =>
        logModeration(tx, {
          actor,
          action: "rescan",
          target: "domain:" + domain,
          details: { scanId },
        }),
      );
    },

    /** The recent moderation log, newest first, with its hash chain. */
    async moderationLog(limit = 100) {
      return sql<
        {
          seq: number;
          at: string;
          actor: string | null;
          action: string;
          target: string;
          details: unknown;
          hash: string;
        }[]
      >`select l.seq::int, l.at, u.email as actor, l.action, l.target, l.details, l.hash
        from moderation_log l left join "user" u on u.id = l.actor
        order by l.seq desc limit ${Math.min(limit, 500)}`;
    },

    /** Browsers that agreed with a published report through check runs. */
    async communityChecks(scanId: string) {
      const [row] = await sql<{ count: number }[]>`
        select count(*)::int as count from volunteer_jobs
        where scan_id = ${scanId} and kind in ('verify', 'recheck') and outcome = 'accepted'`;
      return row?.count ?? 0;
    },
  };
}
