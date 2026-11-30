import { domain } from "@datadeal/contracts";
import {
  defaultRefreshPointCost,
  proMonthlyBoosts,
} from "@datadeal/contracts/paper-plane";
import type { Sql, TransactionSql } from "postgres";
import { applyReportPoints } from "./report-points";

type Admission =
  | { code: "accepted" | "scan_in_progress"; id: string }
  | { code: "domain_cooldown"; retryAfter: number }
  | { code: "queue_full" | "watchlist_disabled" };
type Enqueue = (
  tx: TransactionSql,
  domain: string,
  userId: string,
  client: string | null,
  daily: string | null,
) => Promise<Admission>;
class InsufficientPoints extends Error {}

/**
 * A scan request paid by its requester: Pro members spend one of their
 * monthly included scans first (which also skip the line), everyone else
 * spends points. A scan that fails or finds no usable evidence gives both
 * back once (refundPointRefresh).
 */
export function pointRefreshStorage(sql: Sql, enqueue: Enqueue) {
  return async function refreshWithPoints(
    userId: string,
    input: string,
    requestId: string,
    client: string | null,
    daily: string | null,
    pro = false,
  ) {
    const host = domain.parse(input);
    try {
      return await sql.begin(async (tx) => {
        // Same-body retries resolve before looking at current cooldown/balance.
        await tx`select pg_advisory_xact_lock(hashtextextended(${"point-refresh:" + userId + ":" + requestId},0))`;
        const [previous] = await tx<
          { domain: string; scan_id: string; cost: number; refunded: boolean }[]
        >`
          select r.domain, r.scan_id, r.cost, exists (
            select 1 from report_point_ledger where operation='scan_refresh_refund' and reference_id=r.scan_id
          ) as refunded
          from report_point_refreshes r where r.user_id=${userId} and r.request_id=${requestId}`;
        if (previous)
          return previous.domain === host
            ? ({
                code: previous.refunded ? "refunded" : "accepted",
                id: previous.scan_id,
                points: previous.cost,
              } as const)
            : ({ code: "conflict" } as const);
        const queued = await enqueue(tx, host, userId, client, daily);
        if (queued.code !== "accepted") return queued;
        if (pro) {
          await tx`select id from "user" where id = ${userId} for update`;
          const [used] = await tx<{ count: number }[]>`
            select count(*)::int as count from pro_queue_boosts
            where user_id = ${userId} and created_at >= date_trunc('month', now())`;
          if ((used?.count ?? 0) < proMonthlyBoosts) {
            await tx`insert into pro_queue_boosts(scan_id, user_id) values(${queued.id}, ${userId})`;
            await tx`update scan_jobs set boosted = true where scan_id = ${queued.id}`;
            return { code: "accepted", id: queued.id, points: 0 } as const;
          }
        }
        const cost = defaultRefreshPointCost;
        const applied = await applyReportPoints(tx, {
          userId,
          delta: -cost,
          operation: "scan_refresh",
          referenceId: queued.id,
        });
        // A failed debit must roll the new job and all admission buckets back.
        if (applied === "insufficient") throw new InsufficientPoints();
        if (applied !== "applied")
          throw new Error("Unexpected existing refresh debit for a new scan");
        await tx`insert into report_point_refreshes(user_id, request_id, domain, scan_id, cost)
          values (${userId},${requestId},${host},${queued.id},${cost})`;
        return { code: "accepted", id: queued.id, points: cost } as const;
      });
    } catch (error) {
      if (error instanceof InsufficientPoints)
        return { code: "insufficient_points" } as const;
      throw error;
    }
  };
}

export async function refundPointRefresh(tx: TransactionSql, scanId: string) {
  // An included Pro scan goes back to the month's allowance.
  await tx`delete from pro_queue_boosts where scan_id = ${scanId}`;
  const [debit] = await tx<{ user_id: string; cost: number }[]>`
    select user_id,cost from report_point_refreshes where scan_id=${scanId}`;
  if (debit)
    await applyReportPoints(tx, {
      userId: debit.user_id,
      operation: "scan_refresh_refund",
      referenceId: scanId,
      delta: debit.cost,
    });
}
