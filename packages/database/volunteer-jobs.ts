import { randomUUID } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import {
  browserScanFacts,
  browserScansAgree,
  browserScanUpload,
  reportBrowserFacts,
  type BrowserScanFacts,
  type BrowserScanUpload,
} from "@datadeal/contracts/browser-scan";
import { scanReport } from "@datadeal/contracts";
import { rewardBrowserUpload, submitBrowserScanTx } from "./browser-uploads";
import { checkRunPoints } from "./collector-trust";

/** How long an assigned job may take before it goes to someone else. */
export const volunteerJobMinutes = 10;

export type VolunteerJob = {
  id: string;
  domain: string;
  kind: "blocked" | "verify" | "recheck";
  expiresAt: string;
};

/** Disagreements with the worker before a device stops counting. */
export const untrustedAfterDisagreements = 2;

function knownFacts(report: unknown) {
  const parsed = report === null ? null : scanReport.safeParse(report);
  return parsed?.success ? reportBrowserFacts(parsed.data) : null;
}

/**
 * Whether a check run agrees with the worker's scan. Its facts come from the
 * stored upload, so runs stored before per-visit facts are compared visit by
 * visit too. Consent outcomes are not compared (see browserScansAgree).
 */
function uploadAgrees(
  job: { payload: unknown; facts: unknown },
  known: BrowserScanFacts,
) {
  const upload = browserScanUpload.safeParse(job.payload);
  const facts = upload.success
    ? browserScanFacts(upload.data)
    : (job.facts as BrowserScanFacts);
  return browserScansAgree(facts, known, { matchCoverage: false });
}

/**
 * Compares check runs with the finished scan they measured, and pays for an
 * agreeing result. A verify run checks a worker scan: disagreeing with it
 * costs the device credibility. A re-check measures a report published from
 * visitors' browsers: disagreeing opens a dispute for a moderator, since it
 * isn't known which side is wrong. A scan without browser visits (or a
 * failed one) cannot confirm anything.
 */
export async function settleVerifyJobs(
  tx: TransactionSql,
  scanId: string,
  report: unknown,
) {
  const jobs = await tx<
    {
      id: string;
      kind: "verify" | "recheck";
      domain: string;
      upload_id: string;
      payload: unknown;
      facts: unknown;
      device_id: string | null;
      ignored: boolean;
    }[]
  >`
    select v.id, v.kind, v.domain, v.upload_id, u.payload, u.facts, v.device_id, u.ignored
    from volunteer_jobs v join browser_scan_uploads u on u.id = v.upload_id
    where v.scan_id = ${scanId} and v.outcome = 'pending' for update of v`;
  if (!jobs.length) return;
  const known = knownFacts(report);
  for (const job of jobs) {
    const agreed = known !== null && uploadAgrees(job, known);
    // An untrusted device's result is still compared, never paid.
    if (agreed) await rewardBrowserUpload(tx, job.upload_id, checkRunPoints);
    await tx`update volunteer_jobs set outcome = ${
      known === null ? "unconfirmed" : agreed ? "accepted" : "disagreed"
    } where id = ${job.id}`;
    if (known === null || agreed || job.ignored) continue;
    if (job.kind === "recheck") {
      await tx`insert into report_disputes(scan_id, domain, reason)
        values(${scanId}, ${job.domain}, 'A re-check by another browser disagreed')
        on conflict (scan_id) do update set resolved_at = null, outcome = null,
          reason = excluded.reason, opened_at = now()
        where report_disputes.resolved_at is not null`;
      continue;
    }
    // The worker's scan is the known answer: a device that keeps reporting
    // something else quietly stops counting.
    if (job.device_id)
      await tx`update volunteer_devices set untrusted_at = now()
        where id = ${job.device_id} and untrusted_at is null
          and (select count(*) filter (where outcome = 'disagreed')
               from volunteer_jobs where device_id = ${job.device_id} and kind = 'verify')
              >= ${untrustedAfterDisagreements}
          and (select count(*) filter (where outcome = 'disagreed')
               from volunteer_jobs where device_id = ${job.device_id} and kind = 'verify')
              > (select count(*) filter (where outcome = 'accepted')
               from volunteer_jobs where device_id = ${job.device_id} and kind = 'verify')`;
  }
}

export function volunteerStorage(sql: Sql) {
  return {
    /**
     * The next job for this person's browser, from the same queue as the
     * worker. Sites that turned the worker away come first (those one more
     * agreeing result would publish before the rest), then waiting worker
     * scans to cross-check. An unfinished job is handed back unchanged.
     */
    async nextVolunteerJob(
      userId: string,
      deviceId?: string,
      networkHash?: string,
      /** How check runs are mixed in; tests pass a fixed value. */
      random: () => number = Math.random,
    ): Promise<{ status: "job"; job: VolunteerJob } | { status: "none" }> {
      const device = deviceId ?? null;
      const network = networkHash ?? null;
      return sql.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtextextended(${"volunteer:" + userId}, 0))`;
        const [open] = await tx<VolunteerJob[]>`
          select id, domain, kind, expires_at as "expiresAt" from volunteer_jobs
          where user_id = ${userId} and completed_at is null and expires_at > now()
          order by created_at desc limit 1`;
        if (open) return { status: "job" as const, job: open };
        // A banned account gets nothing to do.
        const [banned] =
          await tx`select 1 from account_bans where user_id = ${userId}`;
        if (banned) return { status: "none" as const };
        // Sites this person is tied to are never theirs to measure: watched
        // or requested through the API, or on their own email domain.
        const [owner] = await tx<{ email: string }[]>`
          select email from "user" where id = ${userId}`;
        const emailDomain = owner?.email.split("@")[1]?.toLowerCase() ?? "";
        const tied = (
          await tx<{ domain: string }[]>`
            select domain from site_monitors where user_id = ${userId}
            union select domain from point_api_operations where user_id = ${userId}`
        ).map((row) => row.domain);
        // No job cap: more measurements help, and points are only paid once
        // independent collectors agree. A site is off-limits to this person
        // only while their own scan of it waits for confirmation (until
        // someone confirms it or a newer scan is requested). Order among
        // eligible sites is random, so nobody can arrange to get a site.
        const [blocked] = await tx<{ domain: string }[]>`
          select s.domain from scans s
          where s.failure = 'blocked'
            and s.requested_at = (select max(requested_at) from scans x where x.domain = s.domain)
            and s.domain <> all(${tied})
            and not (${emailDomain} <> '' and (s.domain = ${emailDomain}
              or ${emailDomain} like '%.' || s.domain))
            and not exists (select 1 from browser_scan_uploads u
              where u.domain = s.domain and u.user_id = ${userId}
                and u.scan_id is null and u.created_at > s.requested_at)
            and not exists (select 1 from volunteer_jobs v
              where v.domain = s.domain and v.completed_at is null and v.expires_at > now())
          -- First the sites this browser can help confirm: another account,
          -- device and network already measured them.
          order by exists (select 1 from browser_scan_uploads u
              where u.domain = s.domain and u.scan_id is null and not u.ignored
                and u.user_id <> ${userId}
                and u.created_at > now() - interval '7 days'
                and (${device}::uuid is null or u.device_id is null or u.device_id <> ${device}::uuid)
                and (${network}::text is null or u.network_hash is null or u.network_hash <> ${network}::text)) desc,
            random()
          limit 1`;
        // Check runs. None of them says it is one.
        // A scan waiting for the worker: the worker's result checks this one.
        const [waiting] = await tx<{ domain: string; scanId: string }[]>`
          select s.domain, s.id as "scanId" from scan_jobs j join scans s on s.id = j.scan_id
          where j.upload_id is null and s.state = 'queued'
            and not (j.owner is not null and j.lease_until > now())
            and s.domain <> all(${tied})
            and not exists (select 1 from volunteer_jobs v where v.scan_id = s.id)
          order by random() limit 1`;
        // A recent report from DataDeal's own scan: its answer is known.
        const [published] = await tx<{ domain: string; scanId: string }[]>`
          select s.domain, s.id as "scanId" from scans s
          where s.state in ('completed', 'partially_completed') and s.withdrawn_at is null
            and s.report->'demo' = 'false'::jsonb
            and coalesce(s.report->>'collectedBy', '') <> 'visitor_browser'
            and s.requested_at > now() - interval '14 days'
            and s.requested_at = (select max(requested_at) from scans x where x.domain = s.domain)
            and s.domain <> all(${tied})
            and not exists (select 1 from volunteer_jobs v
              where v.scan_id = s.id and v.user_id = ${userId})
          order by random() limit 1`;
        // A report published from visitors' browsers that is due a re-check:
        // disputed, or older than a week and not re-checked in a month.
        const [recheck] = await tx<{ domain: string; scanId: string }[]>`
          select s.domain, s.id as "scanId" from scans s
          where s.state in ('completed', 'partially_completed') and s.withdrawn_at is null
            and s.report->>'collectedBy' = 'visitor_browser'
            and s.requested_at = (select max(requested_at) from scans x where x.domain = s.domain)
            and s.domain <> all(${tied})
            and not exists (select 1 from browser_scan_uploads u
              where u.scan_id = s.id and u.user_id = ${userId})
            and not exists (select 1 from volunteer_jobs v
              where v.scan_id = s.id and v.user_id = ${userId})
            and (exists (select 1 from report_disputes d
                  where d.scan_id = s.id and d.resolved_at is null)
              or (s.requested_at < now() - interval '7 days'
                and not exists (select 1 from volunteer_jobs v
                  where v.scan_id = s.id and v.kind = 'recheck' and v.outcome = 'accepted'
                    and v.created_at > now() - interval '30 days')))
          order by exists (select 1 from report_disputes d
              where d.scan_id = s.id and d.resolved_at is null) desc, random()
          limit 1`;
        // Mostly real work while there is some; checks fill the rest.
        const checkSite = waiting ?? published;
        const check = recheck
          ? { ...recheck, kind: "recheck" as const }
          : checkSite
            ? { ...checkSite, kind: "verify" as const }
            : null;
        const target =
          blocked && (!check || random() < 0.8)
            ? { domain: blocked.domain, kind: "blocked" as const, scanId: null }
            : check;
        if (!target) return { status: "none" as const };
        const [job] = await tx<VolunteerJob[]>`
          insert into volunteer_jobs(id, user_id, domain, kind, scan_id, device_id,
            network_hash, expires_at)
          values(${randomUUID()}, ${userId}, ${target.domain}, ${target.kind}, ${target.scanId},
            ${device}, ${network},
            now() + make_interval(mins => ${volunteerJobMinutes}))
          returning id, domain, kind, expires_at as "expiresAt"`;
        return { status: "job" as const, job };
      });
    },

    /**
     * The result of an assigned job. It must come from the person the job was
     * given to, before it expired, for the same site.
     */
    async submitVolunteerResult(
      userId: string,
      jobId: string,
      upload: BrowserScanUpload | null,
      single = false,
    ): Promise<
      | {
          status:
            "not_found" | "expired" | "mismatch" | "skipped" | "duplicate";
        }
      | { status: "accepted" | "pending" | "disagreed" | "unconfirmed" }
    > {
      return sql.begin(async (tx) => {
        const [job] = await tx<
          {
            domain: string;
            kind: "blocked" | "verify" | "recheck";
            scan_id: string | null;
            expired: boolean;
            completed: boolean;
            device_id: string | null;
            network_hash: string | null;
            untrusted: boolean;
          }[]
        >`select v.domain, v.kind, v.scan_id, v.device_id, v.network_hash,
            v.expires_at < now() - interval '2 minutes' as expired,
            v.completed_at is not null as completed,
            (coalesce(d.untrusted_at is not null or d.banned_at is not null, false)
              or exists (select 1 from account_bans b where b.user_id = v.user_id)) as untrusted
          from volunteer_jobs v left join volunteer_devices d on d.id = v.device_id
          where v.id = ${jobId} and v.user_id = ${userId} for update of v`;
        if (!job || job.completed) return { status: "not_found" as const };
        if (job.expired) {
          await tx`update volunteer_jobs set completed_at = now(), outcome = 'unconfirmed' where id = ${jobId}`;
          return { status: "expired" as const };
        }
        // The browser could not measure the site (it was blocked there too).
        if (!upload) {
          await tx`update volunteer_jobs set completed_at = now(), outcome = 'unconfirmed' where id = ${jobId}`;
          return { status: "skipped" as const };
        }
        if (upload.domain !== job.domain)
          return { status: "mismatch" as const };
        if (job.kind === "blocked") {
          const result = await submitBrowserScanTx(tx, userId, upload, single, {
            deviceId: job.device_id,
            networkHash: job.network_hash,
            ignored: job.untrusted,
          });
          if (result.status === "duplicate") {
            await tx`update volunteer_jobs set completed_at = now(), outcome = 'unconfirmed' where id = ${jobId}`;
            return { status: "duplicate" as const };
          }
          const outcome = result.status === "queued" ? "accepted" : "pending";
          await tx`update volunteer_jobs set completed_at = now(), outcome = ${outcome},
            upload_id = ${result.uploadId} where id = ${jobId}`;
          return { status: outcome };
        }
        // A check run: stored against the scan it checks, never used to publish.
        const uploadId = randomUUID();
        await tx`insert into browser_scan_uploads(id, domain, user_id, payload, facts, scan_id,
            device_id, network_hash, ignored)
          values(${uploadId}, ${job.domain}, ${userId}, ${JSON.stringify(upload)}::text::jsonb,
            ${JSON.stringify(browserScanFacts(upload))}::text::jsonb, ${job.scan_id},
            ${job.device_id}, ${job.network_hash}, ${job.untrusted})`;
        await tx`update volunteer_jobs set completed_at = now(), outcome = 'pending',
          upload_id = ${uploadId} where id = ${jobId}`;
        const [scan] = await tx<{ state: string; report: unknown }[]>`
          select state, report from scans where id = ${job.scan_id}`;
        if (scan && scan.state !== "queued" && scan.state !== "fetching") {
          await settleVerifyJobs(tx, job.scan_id!, scan.report);
          const [settled] = await tx<
            { outcome: "accepted" | "disagreed" | "unconfirmed" }[]
          >`
            select outcome from volunteer_jobs where id = ${jobId}`;
          return { status: settled.outcome };
        }
        return { status: "pending" as const };
      });
    },

    /** Registers a browser for background work mode; returns its id. */
    async createVolunteerDevice(userId: string, tokenHash: string) {
      const id = randomUUID();
      await sql`insert into volunteer_devices(id, user_id, token_hash)
        values(${id}, ${userId}, ${tokenHash})`;
      return id;
    },

    /** The account behind a work-mode device token, or null if revoked. */
    async volunteerDevice(id: string, tokenHash: string) {
      const [row] = await sql<{ userId: string }[]>`
        update volunteer_devices set last_seen_at = now()
        where id = ${id} and token_hash = ${tokenHash} and revoked_at is null
        returning user_id as "userId"`;
      return row ? { userId: row.userId, deviceId: id } : null;
    },

    /** Stops work mode on one device, or on all of this person's devices. */
    async revokeVolunteerDevices(userId: string, deviceId?: string) {
      await sql`update volunteer_devices set revoked_at = now(), token_hash = null
        where user_id = ${userId} and revoked_at is null
          and (${deviceId ?? null}::uuid is null or id = ${deviceId ?? null}::uuid)`;
      // Jobs those devices were still holding go back to the queue.
      await sql`update volunteer_jobs set completed_at = now(), outcome = 'unconfirmed'
        where user_id = ${userId} and completed_at is null`;
    },

    /** This person's recent work-mode jobs, newest first, with points paid. */
    async volunteerHistory(userId: string, limit = 25) {
      return sql<
        {
          id: string;
          domain: string;
          kind: "blocked" | "verify" | "recheck";
          outcome:
            | "pending"
            | "accepted"
            | "disagreed"
            | "unconfirmed"
            | "expired"
            | null;
          at: string;
          points: number;
        }[]
      >`select v.id, v.domain, v.kind,
          case when v.completed_at is null and v.expires_at < now() then 'expired'
            else v.outcome end as outcome,
          coalesce(v.completed_at, v.created_at) as at,
          v.points
        from volunteer_jobs v where v.user_id = ${userId}
        order by v.created_at desc limit ${Math.min(limit, 100)}`;
    },

    /** This person's work-mode totals for the work page. */
    async volunteerSummary(userId: string) {
      const [row] = await sql<
        { accepted: number; pending: number; points: number }[]
      >`select
          count(*) filter (where v.outcome = 'accepted')::int as accepted,
          count(*) filter (where v.outcome = 'pending')::int as pending,
          (select coalesce(sum(delta), 0)::int from report_point_ledger
            where user_id = ${userId} and operation = 'volunteer_scan') as points
        from volunteer_jobs v where v.user_id = ${userId}`;
      return {
        accepted: row?.accepted ?? 0,
        pending: row?.pending ?? 0,
        points: row?.points ?? 0,
      };
    },

  };
}
