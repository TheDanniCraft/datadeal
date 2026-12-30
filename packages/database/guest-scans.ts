import { domain } from "@datadeal/contracts";
import { randomUUID } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";

type Refusal =
  | { code: "scan_in_progress"; id: string }
  | { code: "domain_cooldown"; retryAfter: number }
  | { code: "queue_full" | "daily_limit" | "hourly_limit" };
type Admission = { code: "accepted"; id: string } | Refusal;
type Enqueue = (
  tx: TransactionSql,
  host: string,
  client: string | null,
  daily: string | null,
) => Promise<Admission>;
/** Undoes a trial run of the queue while handing its answer back. */
class TrialRun extends Error {
  constructor(readonly admission: Admission) {
    super("Trial run");
  }
}

/**
 * Scans paid by a guest with one rewarded ad. The finished ad leaves a scan
 * ticket for one domain in this browser, valid for 24 hours. Queueing the scan
 * uses it up; a scan that fails gives it back (refundGuestScan).
 */
export function guestScanStorage(sql: Sql, enqueue: Enqueue) {
  return {
    /**
     * Reserves the ad, but only when the scan could be queued right now, so
     * nobody watches an ad for a scan that is refused afterwards.
     */
    async reserveGuestScan(
      input: string,
      browserHash: string,
      client: string | null,
      daily: string | null,
    ): Promise<{ code: "reserved"; id: string } | Refusal> {
      const host = domain.parse(input);
      try {
        await sql.begin(async (tx) => {
          throw new TrialRun(await enqueue(tx, host, client, daily));
        });
      } catch (error) {
        if (!(error instanceof TrialRun)) throw error;
        if (error.admission.code !== "accepted") return error.admission;
      }
      const id = randomUUID();
      await sql`insert into report_reward_offers(id,host,browser_hash,offer) values(${id},${host},${browserHash},'scan')`;
      return { code: "reserved", id };
    },
    async hasGuestScan(input: string, browserHash: string) {
      const [row] = await sql`
        select 1 from report_reward_offers
        where offer='scan' and state='ready' and host=${domain.parse(input)}
          and browser_hash=${browserHash} and completed_at>now()-interval '24 hours'
        limit 1`;
      return Boolean(row);
    },
    /** Queues the scan and uses up the ticket together, or does neither. */
    async redeemGuestScan(
      input: string,
      browserHash: string,
      client: string | null,
      daily: string | null,
    ): Promise<Admission | { code: "no_ticket" }> {
      const host = domain.parse(input);
      return sql.begin(async (tx) => {
        const [ticket] = await tx<{ id: string }[]>`
          select id from report_reward_offers
          where offer='scan' and state='ready' and host=${host}
            and browser_hash=${browserHash} and completed_at>now()-interval '24 hours'
          order by completed_at limit 1 for update`;
        if (!ticket) return { code: "no_ticket" } as const;
        const queued = await enqueue(tx, host, client, daily);
        if (queued.code === "accepted")
          await tx`update report_reward_offers set state='scanned',scan_id=${queued.id} where id=${ticket.id}`;
        return queued;
      });
    },
  };
}

/** The ad was watched, but its scan failed: the ticket works again for a day. */
export async function refundGuestScan(tx: TransactionSql, scanId: string) {
  await tx`update report_reward_offers
    set state='ready',scan_id=null,completed_at=now()
    where offer='scan' and state='scanned' and scan_id=${scanId}`;
}
