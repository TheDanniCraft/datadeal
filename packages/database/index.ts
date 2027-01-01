import {
  browserScanUpload,
  type BrowserScanUpload,
} from "@datadeal/contracts/browser-scan";
import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type TransactionSql } from "postgres";
import {
  domain,
  privacyPreference,
  policySummaryAddendum,
  scanReport,
  scanStage,
  type ScanStage,
  type PrivacyPreference,
  siteDomain,
} from "@datadeal/contracts";
import {
  acceptAllScoreChange,
  calculateScore,
  contextualRulesRevision,
  calculateAcceptAllScore,
  calculateRejectScore,
  evaluateHeadline,
  hasReportContent,
  gradeForScore,
  inventoryRating,
  reportSignals,
} from "@datadeal/scoring";
import { refreshRecipientPhases } from "@datadeal/contracts/storage-inventory";
import { apiTokenStorage } from "./api-tokens";
import { creemCreditStorage } from "./creem-credit-storage";
import { proCheckoutStorage } from "./pro-checkouts";
export { creemCreditsClient, CreemCreditError } from "./creem-credit-client";
// Creem-held credits are kept for history and export only; API usage is paid in points.
import { nativeUsageStorage } from "./native-usage";
import { pointStorage, refundApiPointScan } from "./points";
import { insightStorage } from "./site-facts";
export { pointPackReference, type PointApiKind } from "./points";
export {
  insightMinimum,
  parseTags,
  connectionFilter,
  matchesConnection,
  siteFacts,
  type SiteCookie,
  type SiteFacts,
} from "./site-facts";
import {
  apiCreditStorage,
  applyApiCreditCharge,
  hasBillableScanEvidence,
  refundFailedApiScan,
  type ApiCreditCharge,
} from "./api-credits";
import * as schema from "./schema";
export { applyReportPoints } from "./report-points";
import { applyReportPoints } from "./report-points";
import { submitBrowserScanTx } from "./browser-uploads";
import { volunteerStorage, settleVerifyJobs } from "./volunteer-jobs";
import { moderationStorage } from "./moderation";
import { moderationLookupStorage } from "./moderation-lookup";
import { scanProblemStorage } from "./scan-problems";
import { visitorOnlyMaxScore } from "./collector-trust";
export * from "./collector-trust";
export type { Role, FlagReason } from "./moderation";
export { flagStake } from "./moderation";
export type { ScanProblemDetails, ScanProblemKind } from "./scan-problems";
import {
  nextWatchCheck,
  watchCheckCost,
  watchFreshWindowHours,
  watchSchedule,
  watchScheduleError,
  type WatchSchedule,
} from "@datadeal/contracts/watch-schedule";
import {
  freeRescanSites,
  proIncludedWatches,
  proMonthlyBoosts,
  queueBoostCost,
} from "@datadeal/contracts/paper-plane";
import { guestScanStorage, refundGuestScan } from "./guest-scans";
import { paperPlaneStorage } from "./paper-plane";
import { postgresScanArtifacts } from "./scan-artifacts";
import { scanRewardStorage } from "./scan-rewards";
import { pointRefreshStorage, refundPointRefresh } from "./point-refresh";
import { watchlistAlerts } from "./watchlist-alerts";
import { sendScanAlerts, type AlertMailer } from "./alert-mail";
export { alertMailer, alertMessage, type AlertMailer } from "./alert-mail";
export { escapeHtml, mailer, type Mailer, type OutgoingMail } from "./mail";
export { mailHtml, mailText, type MailContent } from "./mail-layout";

export type { ApiTokenRecord } from "./api-tokens";
export type { ScanStage } from "@datadeal/contracts";
export type {
  ScanRewardHolder,
  VerifiedScanRewardReceipt,
} from "./scan-rewards";

class ScanRequestLimitReached extends Error {
  constructor(readonly window: "hour" | "day") {
    super("Scan request limit reached");
  }
}

async function debitScanRequest(
  tx: TransactionSql,
  client: string | null,
  daily: string | null,
) {
  const buckets = [
    ...(daily ? [{ key: daily, maximum: 5, window: "day" as const }] : []),
    ...(client ? [{ key: client, maximum: 10, window: "hour" as const }] : []),
    { key: "global", maximum: 120, window: "hour" as const },
  ];
  for (const { key, maximum, window } of buckets) {
    const [allowed] = await tx`
            insert into scan_request_limits(bucket, hour, hits) values(${key}, date_trunc(${window}, now(), 'UTC'), 1)
            on conflict (bucket) do update
            set hour = excluded.hour,
                hits = case when scan_request_limits.hour = excluded.hour then scan_request_limits.hits + 1 else 1 end
            where scan_request_limits.hour < excluded.hour or
              (scan_request_limits.hour = excluded.hour and scan_request_limits.hits < ${maximum})
            returning hits`;
    if (!allowed) throw new ScanRequestLimitReached(window);
  }
}

const shared = globalThis as typeof globalThis & {
  datadealDevelopmentPool?: ReturnType<typeof postgres>;
};

class WatchRetry extends Error {}

/** One ledger entry per watch and scheduled check. */
function watchCheckReference(userId: string, host: string, due: Date) {
  const hex = createHash("md5")
    .update(`watch:${userId}|${host}|${new Date(due).toISOString()}`)
    .digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function connect(url: string, { reusePool = false } = {}) {
  const sql = reusePool
    ? (shared.datadealDevelopmentPool ??= postgres(url, { max: 5 }))
    : postgres(url, { max: 5 });
  const db = drizzle(sql, { schema });
  // Both directions of the provider graph use the same recorded visits. A
  // sampled page must match its selection and consent outcome in this scan.
  function measuredGraphVisit() {
    return sql`
      source->'observation'->'finalPageKnown' is distinct from 'false'::jsonb
      and (
        (source->'observation'->>'type' = 'browser_consent_counts'
          and (latest.report->'consentCoverage' is null or
            latest.report->'consentCoverage'->>(source->>'consentScenario') = 'measured'))
        or (source->'observation'->>'type' = 'browser_content_page'
          and source->'observation'->'requests' > '0'::jsonb
          and exists (
            select 1 from jsonb_array_elements(latest.report->'pageSample'->'pages')
              with ordinality as sampled(page, ordinal)
            where source->>'id' = concat('browser-page-', ordinal, '-', source->>'consentScenario')
              and page->'coverage'->>(source->>'consentScenario') = 'measured'
              and split_part(page->>'url', '/', 1) = 'https:'
              and split_part(source->>'url', '/', 1) = 'https:'
              and (split_part(page->>'url', '/', 3) = latest.domain or
                (latest.domain not like 'www.%' and split_part(page->>'url', '/', 3) = 'www.' || latest.domain))
              and split_part(source->>'url', '/', 3) = split_part(page->>'url', '/', 3)
          ))
      )`;
  }
  async function enqueueScan(
    tx: TransactionSql,
    input: string,
    source: "manual" | "watchlist" | "monitor",
    priorityUserId?: string,
    admission?: {
      client: string | null;
      daily: string | null;
      reuseExisting?: boolean;
    },
  ) {
    const host = domain.parse(input);
    await tx`insert into domains(name) values(${host}) on conflict do nothing`;
    await tx`select name from domains where name = ${host} for update`;
    if (source === "watchlist") {
      const [watcher] =
        await tx`select 1 from watchlists w where w.domain = ${host} and w.document_alerts
            and exists (select 1 from subscriptions s where s.user_id = w.user_id
              and s.access_until > now() and s.status in ('active','canceled','past_due')) limit 1`;
      if (!watcher) return { code: "watchlist_disabled" } as const;
    }
    // Development only: rescan without waiting. Production builds always run
    // with NODE_ENV=production, where the flag has no effect.
    const skipCooldown =
      source === "manual" &&
      process.env.NODE_ENV !== "production" &&
      process.env.DATADEAL_DEV_SKIP_SCAN_COOLDOWN === "true";
    const cooldownHours = skipCooldown
      ? 0
      : source === "manual"
        ? 1
        : source === "monitor"
          ? 0
          : 168;
    const [existing] = await tx<
      { id: string; state: string; retryAfter: number }[]
    >`select id, state, greatest(1, ceil(extract(epoch from requested_at + interval '1 hour' - now())))::int as "retryAfter" from scans where domain = ${host}
          and (state in ('queued', 'fetching') or requested_at > now() - make_interval(hours => ${cooldownHours}))
          order by (state in ('queued', 'fetching')) desc, requested_at desc limit 1`;
    if (
      existing &&
      admission?.reuseExisting === false &&
      (existing.state === "queued" || existing.state === "fetching")
    )
      return { code: "scan_in_progress", id: existing.id } as const;
    if (existing)
      return admission &&
        existing.state !== "queued" &&
        existing.state !== "fetching"
        ? ({
            code: "domain_cooldown",
            retryAfter: existing.retryAfter,
          } as const)
        : ({ code: "accepted", id: existing.id } as const);
    await tx`select pg_advisory_xact_lock(480053)`;
    const [capacity] = await tx`select count(*)::int as count from scan_jobs`;
    if (Number(capacity.count) >= 50) return { code: "queue_full" } as const;
    if (admission)
      await debitScanRequest(tx, admission.client, admission.daily);
    let priority = false;
    if (source === "manual" && priorityUserId) {
      const [eligible] = await tx`select 1
            where exists (select 1 from subscriptions where user_id = ${priorityUserId}
              and access_until > now() and status in ('active','canceled','past_due'))
            and exists (select 1 from scans where domain = ${host}
              and state in ('completed', 'partially_completed') and report->'demo' = 'false'::jsonb)`;
      if (eligible) {
        const bucket =
          "pro:" + createHash("sha256").update(priorityUserId).digest("hex");
        const [credit] = await tx`
              insert into scan_request_limits(bucket, hour, hits) values(${bucket}, date_trunc('hour', now()), 1)
              on conflict (bucket) do update
                set hour = excluded.hour,
                    hits = case when scan_request_limits.hour = excluded.hour then scan_request_limits.hits + 1 else 1 end
              where scan_request_limits.hour < excluded.hour or
                (scan_request_limits.hour = excluded.hour and scan_request_limits.hits < 3)
              returning hits`;
        priority = Boolean(credit);
      }
    }
    const id = randomUUID();
    await tx`insert into scans(id, domain, state) values(${id}, ${host}, 'queued')`;
    await tx`insert into scan_jobs(scan_id, priority) values(${id}, ${priority})`;
    return { code: "accepted", id } as const;
  }
  const refreshWithPoints = pointRefreshStorage(
    sql,
    (tx, host, userId, client, daily) =>
      enqueueScan(tx, host, "manual", userId, {
        client,
        daily,
        reuseExisting: false,
      }),
  );
  const proCheckouts = proCheckoutStorage(sql);
  /** A paid scan request that reports a reached limit instead of throwing. */
  const enqueuePaidScan = async (
    tx: TransactionSql,
    host: string,
    client: string | null,
    daily: string | null,
  ) => {
    try {
      const result = await tx.savepoint((sp) =>
        enqueueScan(sp, host, "manual", undefined, {
          client,
          daily,
          reuseExisting: false,
        }),
      );
      if (result.code === "watchlist_disabled")
        throw new Error("Unexpected watchlist decision");
      return result;
    } catch (error) {
      if (error instanceof ScanRequestLimitReached)
        return {
          code: error.window === "day" ? "daily_limit" : "hourly_limit",
        } as const;
      throw error;
    }
  };
  // API scans run without a web client and share one daily bucket per account.
  const enqueueApiScan = (tx: TransactionSql, host: string, userId: string) =>
    enqueuePaidScan(
      tx,
      host,
      null,
      "daily:account:" + createHash("sha256").update(userId).digest("hex"),
    );

  return {
    async requestPointRefresh(...args: Parameters<typeof refreshWithPoints>) {
      try {
        return await refreshWithPoints(...args);
      } catch (error) {
        if (error instanceof ScanRequestLimitReached)
          return {
            code: error.window === "day" ? "daily_limit" : "hourly_limit",
          } as const;
        throw error;
      }
    },
    ...apiTokenStorage(sql),
    ...creemCreditStorage(sql),
    ...proCheckouts,
    ...nativeUsageStorage(sql, enqueueApiScan),
    ...pointStorage(sql, enqueueApiScan),
    ...apiCreditStorage(sql),
    async apiScanStatus(userId: string, id: string) {
      const [scan] = await sql<
        {
          id: string;
          domain: string;
          state: string;
          requestedAt: Date;
          pointsCharged: number;
          pointsRefunded: number;
          creditsCharged: number;
          creditsRefunded: number;
          reportPublished: boolean;
        }[]
      >`
        select s.id, s.domain, s.state, s.requested_at as "requestedAt",
          op.points as "pointsCharged",
          case when op.refunded_at is null then 0 else op.points end as "pointsRefunded",
          0 as "creditsCharged", 0 as "creditsRefunded",
          (s.report is not null and s.report->>'demo' = 'false') as "reportPublished"
        from point_api_operations op join scans s on s.id = op.scan_id
        where op.user_id = ${userId} and op.scan_id = ${id}
        union all
        select s.id, s.domain, s.state, s.requested_at, 0, 0,
          -entry.delta, coalesce(refund.delta, 0),
          (s.report is not null and s.report->>'demo' = 'false')
        from api_credit_entries entry
        join scans s on s.id = entry.scan_id
        left join api_credit_entries refund
          on refund.scan_id = s.id and refund.kind = 'scan_refund' and refund.user_id = entry.user_id
        where entry.user_id = ${userId} and entry.scan_id = ${id} and entry.kind = 'usage'
        union all
        select s.id,s.domain,s.state,s.requested_at,0,0,op.amount,
          case when op.refunded_at is null then 0 else op.amount end,
          (s.report is not null and s.report->>'demo' = 'false')
        from creem_api_operations op join scans s on s.id=op.scan_id
        where op.user_id=${userId} and op.scan_id=${id}`;
      return scan ?? null;
    },
    async requestApiScan(
      input: string,
      userId: string,
      charge: ApiCreditCharge,
    ) {
      const daily =
        "daily:account:" + createHash("sha256").update(userId).digest("hex");
      try {
        return await sql.begin((tx) =>
          applyApiCreditCharge(tx, userId, charge, async () => {
            const result = await enqueueScan(tx, input, "manual", undefined, {
              client: null,
              daily,
              reuseExisting: false,
            });
            return result.code === "accepted"
              ? { response: { id: result.id }, scanId: result.id }
              : { rejected: result };
          }),
        );
      } catch (error) {
        if (error instanceof ScanRequestLimitReached)
          return { code: "scan_limit", window: error.window } as const;
        throw error;
      }
    },
    ...scanRewardStorage(sql),
    ...paperPlaneStorage(sql),
    ...guestScanStorage(sql, enqueuePaidScan),
    ...volunteerStorage(sql),
    ...moderationStorage(sql),
    ...moderationLookupStorage(sql),
    ...insightStorage(sql),
    ...scanProblemStorage(sql),
    close: () => sql.end(),
    async privacyProfile(userId: string) {
      const [row] =
        await sql`select preference from privacy_profiles where user_id = ${userId}`;
      return row ? privacyPreference.parse(row.preference) : null;
    },
    async setPrivacyProfile(userId: string, preference: PrivacyPreference) {
      const [row] = await sql`insert into privacy_profiles(user_id, preference)
        select ${userId}, ${preference} where exists (
          select 1 from subscriptions where user_id = ${userId}
          and access_until > now() and status in ('active','canceled','past_due')
        )
        on conflict (user_id) do update set preference = excluded.preference
        returning user_id`;
      return Boolean(row);
    },
    getScanArtifact: postgresScanArtifacts(sql).get,
    async checkScanStorage() {
      // Validate schema and read access without reading any stored user data.
      await sql`
        select
          (select report from scans limit 0),
          (select row(priority, stages) from scan_jobs limit 0),
          (select result from scan_analyses limit 0),
          (select row(version,sha256,expires_at) from scan_artifacts limit 0),
          (select hits from scan_request_limits limit 0),
          (select billing_closing from "user" limit 0),
          (select "userId" from session limit 0),
          (select "userId" from account limit 0),
          (select "expiresAt" from verification limit 0),
          (select "lastRequest" from "rateLimit" limit 0),
          (select access_until from subscriptions limit 0),
          (select document_alerts from watchlists limit 0),
          (select score_after from alerts limit 0),
          (select row(schedule, next_check_at, charged_at) from site_monitors limit 0),
          (select sent_at from alert_deliveries limit 0),
          (select row(kind, schedule) from watch_events limit 0),
          (select preference from privacy_profiles limit 0),
          (select receipt_hash from scan_reward_receipts limit 0),
          (select row(expires_at,account_claim_available) from scan_reward_grants limit 0),
          (select row(scan_id,cost) from report_point_refreshes limit 0),
          (select request_count from api_tokens limit 0),
          (select scan_id from api_credit_entries limit 0),
          (select request_id from creem_credit_checkout_requests limit 0),
          (select row(request_id,subscription_id,checkout_id) from pro_checkout_requests limit 0),
          (select row(claim_until, meter_warning_codes, reversal_id) from creem_api_operations limit 0),
          (select product_id from creem_sandbox_credit_products limit 0)
      `;
    },
    /** Score and document changes on the sites this account watches. */
    documentAlerts: (userId: string) => watchlistAlerts(sql, userId),
    /** Emails the watchers of a finished scan's site about its changes. */
    sendScanAlerts: (
      scanId: string,
      mailer: { origin: string; send: AlertMailer },
    ) => sendScanAlerts(sql, scanId, mailer),
    /** Turns watching (alerts and weekly rescans) on or off for a saved site. */
    async setDocumentAlerts(userId: string, input: string, enabled: boolean) {
      const host = domain.parse(input);
      return sql.begin(async (tx) => {
        await tx`select id from "user" where id = ${userId} for update`;
        if (enabled) {
          // Pro includes a few watches; sites already watched stay watched.
          const [count] = await tx<{ watching: number }[]>`
            select count(*)::int as watching from watchlists
            where user_id = ${userId} and document_alerts and domain <> ${host}`;
          if ((count?.watching ?? 0) >= proIncludedWatches)
            return "limit" as const;
        }
        const [row] =
          await tx`update watchlists set document_alerts = ${enabled}
          where user_id = ${userId} and domain = ${host} returning domain`;
        return row ? ("updated" as const) : ("missing" as const);
      });
    },
    async watchingCount(userId: string) {
      const [row] = await sql<{ watching: number }[]>`
        select count(*)::int as watching from watchlists
        where user_id = ${userId} and document_alerts`;
      return row?.watching ?? 0;
    },
    /** Free Pro boosts still available this calendar month. */
    async proBoostsLeft(userId: string) {
      const [row] = await sql<{ used: number }[]>`
        select count(*)::int as used from pro_queue_boosts
        where user_id = ${userId} and created_at >= date_trunc('month', now())`;
      return Math.max(0, proMonthlyBoosts - (row?.used ?? 0));
    },
    async listWatchlist(userId: string) {
      return sql<
        { domain: string; created_at: Date; document_alerts: boolean }[]
      >`
        select domain, created_at, document_alerts from watchlists where user_id = ${userId}
        order by created_at desc, domain`;
    },
    async saveWatchlistDomain(userId: string, input: string) {
      const host = domain.parse(input);
      return sql.begin(async (tx) => {
        const [user] =
          await tx`select id from "user" where id = ${userId} for update`;
        if (!user) return "forbidden";
        // Saving is free with an account; watching (alerts, rescans) is not.
        const [existing] =
          await tx`select 1 from watchlists where user_id = ${userId} and domain = ${host}`;
        if (existing) return "saved";
        const [capacity] =
          await tx`select count(*)::int as count from watchlists where user_id = ${userId}`;
        if (Number(capacity.count) >= 100) return "full";
        await tx`insert into domains(name) values(${host}) on conflict do nothing`;
        await tx`insert into watchlists(user_id, domain, document_alerts) values(${userId}, ${host}, false)`;
        return "saved";
      });
    },
    async isSaved(userId: string, input: string) {
      const [row] = await sql`select 1 from watchlists
        where user_id = ${userId} and domain = ${domain.parse(input)}`;
      return Boolean(row);
    },
    async removeWatchlistDomain(userId: string, input: string) {
      await sql`delete from watchlists where user_id = ${userId} and domain = ${domain.parse(input)}`;
    },
    async prepareBillingClosure(
      userId: string,
      cancel: (subscription: string, customer: string) => Promise<void>,
    ) {
      await sql.begin(async (tx) => {
        const [owner] =
          await tx`select billing_closing from "user" where id = ${userId} for update`;
        if (!owner || owner.billing_closing) return;
        const rows = await tx<{ id: string; customer_id: string }[]>`
          select id, customer_id from subscriptions where user_id = ${userId}
          and status <> 'canceled' order by id`;
        for (const row of rows) await cancel(row.id, row.customer_id);
        // The auth adapter deletes the user after this transaction commits.
        // A paid webhook in that gap must also stop the provider subscription.
        await tx`update "user" set billing_closing = true where id = ${userId}`;
      });
    },
    async billingCustomer(userId: string) {
      return (await proCheckouts.billingSummary(userId))?.customer_id ?? null;
    },
    async hasPro(userId: string) {
      const [sub] =
        await sql`select 1 from subscriptions where user_id = ${userId}
        and access_until > now() and status in ('active','canceled','past_due') limit 1`;
      return Boolean(sub);
    },
    async applyBillingEvent(event: {
      id: string;
      time: number;
      subscription: string;
      customer: string;
      product: string;
      userId?: string;
      existingProductOnly?: boolean;
      status: string;
      accessUntil?: string;
    }) {
      return sql.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(hashtext(${event.subscription}))`;
        const [current] =
          await tx`select event_time, customer_id, product_id, user_id from subscriptions where id = ${event.subscription}`;
        if (
          event.existingProductOnly &&
          (!current ||
            current.product_id !== event.product ||
            current.customer_id !== event.customer)
        )
          return;
        if (current && current.customer_id !== event.customer) return;
        const ownerId = current?.user_id ?? event.userId;
        if (ownerId) {
          const [owner] =
            await tx`select billing_closing from "user" where id = ${ownerId} for share`;
          if (!owner || owner.billing_closing) {
            if (event.status === "active")
              return "cancel_subscription" as const;
            return;
          }
        }
        const [inserted] =
          await tx`insert into billing_events(id) values(${event.id})
          on conflict do nothing returning id`;
        if (!inserted) return;
        if (current) {
          if (event.time <= Number(current.event_time)) return;
          await tx`update subscriptions set product_id = ${event.product}, status = ${event.status},
            access_until = case when ${event.status} = 'active'
              then coalesce(${event.accessUntil ?? null}::timestamptz, access_until)
              else least(access_until, ${event.accessUntil ?? null}::timestamptz) end,
            event_time = ${event.time} where id = ${event.subscription}`;
        } else if (
          event.userId &&
          event.status === "active" &&
          event.accessUntil
        ) {
          await tx`insert into subscriptions(id, user_id, customer_id, product_id, status, access_until, event_time)
            select ${event.subscription}, id, ${event.customer}, ${event.product}, ${event.status}, ${event.accessUntil}, ${event.time}
            from "user" where id = ${event.userId}`;
        } else {
          throw new Error("Subscription has not been provisioned");
        }
      });
    },
    async archivedReports(input: string, scanId: string, includeDemo: boolean) {
      const host = domain.parse(input);
      return sql<{ report: unknown }[]>`
        select s.report from scans s join scans target on target.id = ${scanId} and target.domain = ${host}
        where s.domain = target.domain and s.report is not null
          and target.report is not null and (${includeDemo} or target.report->>'demo' = 'false')
          and (${includeDemo} or s.report->>'demo' = 'false')
          and target.state in ('completed','partially_completed') and s.state in ('completed','partially_completed')
          and (s.requested_at,s.id) <= (target.requested_at,target.id)
        order by s.requested_at desc,s.id desc limit 2`;
    },
    async list(input: string) {
      return db
        .select()
        .from(schema.scans)
        .where(eq(schema.scans.domain, domain.parse(input)))
        .orderBy(desc(schema.scans.requestedAt), desc(schema.scans.id))
        .limit(20);
    },
    async olderPublishedReports(host: string, beforeId: string) {
      return sql<{ id: string; state: string; report: unknown }[]>`
        select s.id, s.state, s.report from scans s
        join scans cursor on cursor.id = ${beforeId} and cursor.domain = s.domain
        where s.domain = ${host}
          and (s.requested_at, s.id) < (cursor.requested_at, cursor.id)
          and s.state in ('completed', 'partially_completed')
          and s.report is not null
        order by s.requested_at desc, s.id desc
        limit 20`;
    },
    /**
     * The latest published report of recently scanned sites, newest first.
     * Reserved test domains (example.com, .test, …) never show up here.
     */
    /**
     * Changes whenever a published report is added, changed or withdrawn, so
     * that answers worked out from all of them can be kept until then. Reads
     * no report: xmin is the transaction that last wrote the row.
     */
    async publishedVersion() {
      const [row] = await sql<{ version: string }[]>`
        select count(*) || '-' || coalesce(
          md5(string_agg(id::text || xmin::text, ',' order by id)), '') as version
        from scans where state in ('completed', 'partially_completed')`;
      return row.version;
    },
    async recentPublishedDomains({ days = 90, limit = 20 } = {}) {
      const rows = await sql<
        { domain: string; scanId: string; scannedAt: Date; snapshot: unknown }[]
      >`
        select domain, id as "scanId", requested_at as "scannedAt",
          report as snapshot from (
          select distinct on (domain) domain, id, requested_at, report
          from scans where requested_at >= now() - make_interval(days => ${days})
            and report->'demo' = 'false'::jsonb
            and state in ('completed', 'partially_completed')
            and domain !~ '(^|\\.)(example\\.(com|org|net)|test|invalid|localhost|example)$'
          order by domain, requested_at desc, id desc
        ) latest order by requested_at desc, domain limit ${Math.min(5000, limit)}`;
      return rated(rows);
    },
    /**
     * The reports worth finding in a search engine, with their rating if they
     * have one: every site's latest published report that says something
     * about it. Give a domain to look up that one site.
     */
    async publishedReportDomains(only?: string) {
      const rows = await sql<
        { domain: string; scanId: string; scannedAt: Date; snapshot: unknown }[]
      >`
        select distinct on (domain) domain, id as "scanId",
          requested_at as "scannedAt", report as snapshot
        from scans where report->'demo' = 'false'::jsonb
          and state in ('completed', 'partially_completed')
          and domain !~ '(^|\\.)(example\\.(com|org|net)|test|invalid|localhost|example)$'
          ${only === undefined ? sql`` : sql`and domain = ${only}`}
        order by domain, requested_at desc, id desc
        limit 45000`;
      return rows.flatMap(({ snapshot, ...row }) => {
        const parsed = scanReport.safeParse(snapshot);
        if (!parsed.success || !hasReportContent(parsed.data)) return [];
        const { score, grade } = evaluateHeadline(parsed.data).rating;
        return [{ ...row, score, grade }];
      });
    },
    /**
     * Every published site's headline rating, for the extension's icon badge.
     * The extension downloads this list and matches tabs locally, so the
     * sites a person visits never reach DataDeal.
     */
    async publishedRatings() {
      const rows = await sql<
        { domain: string; scanId: string; snapshot: unknown }[]
      >`
        select distinct on (domain) domain, id as "scanId", report as snapshot
        from scans where report->'demo' = 'false'::jsonb
          and state in ('completed', 'partially_completed')
          and domain !~ '(^|\\.)(example\\.(com|org|net)|test|invalid|localhost|example)$'
        order by domain, requested_at desc, id desc
        limit 20000`;
      return rated(rows).flatMap((row) =>
        row.score !== null &&
        (row.headlineScenario === "accepted" ||
          (row.headlineScenario === "default" && row.noChoiceVisit))
          ? [{ domain: row.domain, score: row.score, grade: row.grade }]
          : [],
      );
    },
    /**
     * Cookies and outside domains of every published site's homepage visits,
     * one row per site and consent choice, from each site's latest scan.
     * Feeds the "compared with other sites" figures on a report.
     */
    async consentVisitFigures() {
      return sql<
        {
          domain: string;
          scenario: "default" | "rejected" | "accepted";
          cookies: number;
          outside: number;
        }[]
      >`
        with latest as (
          select distinct on (domain) domain, report
          from scans where report->'demo' = 'false'::jsonb
            and state in ('completed', 'partially_completed')
            and domain !~ '(^|\\.)(example\\.(com|org|net)|test|invalid|localhost|example)$'
          order by domain, requested_at desc, id desc
          limit 20000
        )
        select l.domain, v.scenario, v.cookies, v.outside from latest l
        cross join lateral (
          select distinct on (e->>'consentScenario')
            e->>'consentScenario' as scenario,
            (e->'observation'->>'cookies')::int as cookies,
            jsonb_array_length(e->'observation'->'externalDomains') as outside
          from jsonb_array_elements(l.report->'evidence') with ordinality as x(e, n)
          where e->'observation'->>'type' = 'browser_consent_counts'
            and e->>'consentScenario' in ('default', 'rejected', 'accepted')
          order by e->>'consentScenario', n
        ) v`;
    },
    /** The latest published rating of each domain, in the order given. */
    async latestReports(domains: string[]) {
      if (!domains.length) return [];
      const rows = await sql<
        { domain: string; scanId: string; snapshot: unknown }[]
      >`
        select distinct on (domain) domain, id as "scanId", report as snapshot
        from scans where domain = any(${domains})
          and report->'demo' = 'false'::jsonb
          and state in ('completed', 'partially_completed')
        order by domain, requested_at desc, id desc`;
      const found = rated(rows);
      return domains.flatMap((name) => found.filter((r) => r.domain === name));
    },
    /** Sites whose advanced report this account unlocked, newest first. */
    async unlockedDomains(userId: string) {
      const rows = await sql<{ domain: string }[]>`
        select s.domain from scan_reward_grants g join scans s on s.id = g.scan_id
        where g.user_id = ${userId}
        group by s.domain order by max(g.id) desc limit 24`;
      return rows.map((row) => row.domain);
    },
    async observedProviderReferences(input: string) {
      const provider = domain.parse(input);
      return sql<
        {
          domain: string;
          scanId: string;
          evidenceId: string;
          responded: boolean;
        }[]
      >`
        with latest as (
          select distinct on (domain) id, domain, report, requested_at
          from scans
          where requested_at >= now() - interval '7 days'
            and state in ('completed', 'partially_completed')
            and report->'demo' = 'false'::jsonb
            and domain <> ${provider}
          order by domain, requested_at desc, id desc
        )
        select latest.domain, latest.id as "scanId", matching.id as "evidenceId", matching.responded
        from latest cross join lateral (
          select source->>'id' as id,
            coalesce(source->'observation'->'responseDomains' @> jsonb_build_array(${provider}::text), false) as responded
          from jsonb_array_elements(latest.report->'evidence') as source
          where source->>'scanId' = latest.id::text
            and source->>'kind' = 'observed_technical'
            and ${measuredGraphVisit()}
            and source->'observation'->'externalDomains' @> jsonb_build_array(${provider}::text)
          order by (source->>'consentScenario' = 'default') desc nulls last,
            (source->'observation'->>'type' = 'browser_consent_counts') desc, source->>'id'
          limit 1
        ) matching
        order by latest.requested_at desc, latest.domain
        limit 12`;
    },
    async topObservedProviders() {
      return sql<{ provider: string; sites: number }[]>`
        with latest as (
          select distinct on (domain) id, domain, report
          from scans
          where requested_at >= now() - interval '7 days'
            and state in ('completed', 'partially_completed')
            and report->'demo' = 'false'::jsonb
          order by domain, requested_at desc, id desc
        )
        select destination as provider, count(distinct latest.domain)::int as sites
        from latest
        cross join lateral jsonb_array_elements(latest.report->'evidence') as source
        cross join lateral jsonb_array_elements_text(
          case when source->'observation'->>'type' in ('browser_consent_counts','browser_content_page')
            then source->'observation'->'externalDomains' else '[]'::jsonb end
        ) as destination
        where source->>'scanId' = latest.id::text
          and source->>'kind' = 'observed_technical'
          and ${measuredGraphVisit()}
          and destination <> latest.domain
        group by destination
        order by sites desc, destination
        limit 12`;
    },
    /** Points this account got back for a scan it paid for, if any. */
    async scanRefund(userId: string, scanId: string) {
      const [row] = await sql<{ points: number }[]>`
        select l.delta::int as points from report_point_refreshes r
        join report_point_ledger l on l.user_id = r.user_id
          and l.operation = 'scan_refresh_refund' and l.reference_id = r.scan_id
        where r.user_id = ${userId} and r.scan_id = ${scanId}`;
      return row?.points ?? 0;
    },
    /** Records that a worker is alive and whether it can scan. */
    async workerHeartbeat(worker: string, scanning: boolean, reason?: string) {
      await sql`
        insert into worker_heartbeats (worker, scanning, reason, seen_at)
        values (${worker}, ${scanning}, ${reason ?? null}, now())
        on conflict (worker) do update
        set scanning = excluded.scanning, reason = excluded.reason, seen_at = now()`;
      await sql`delete from worker_heartbeats where seen_at < now() - interval '1 day'`;
    },
    /** Hearts readers gave an article; 0 before the first one. */
    async articleHearts(article: string) {
      const [row] = await sql<{ hearts: number }[]>`
        select hearts from article_hearts where article = ${article}`;
      return row?.hearts ?? 0;
    },
    /** Adds hearts to an article and returns its new total. */
    async addArticleHearts(article: string, hearts: number) {
      const [row] = await sql<{ hearts: number }[]>`
        insert into article_hearts (article, hearts) values (${article}, ${hearts})
        on conflict (article) do update
        set hearts = article_hearts.hearts + excluded.hearts
        returning hearts`;
      return row!.hearts;
    },
    /**
     * Claims the articles nobody has been told about yet, so only one server
     * announces each. The very first call only remembers what is already
     * online and claims nothing.
     */
    async claimUnannouncedArticles(articles: readonly string[]) {
      return sql.begin(async (tx) => {
        await tx`lock table announced_articles in exclusive mode`;
        const [{ first }] = await tx<[{ first: boolean }]>`
          select not exists (select 1 from announced_articles) as first`;
        const added = await tx<{ article: string }[]>`
          insert into announced_articles (article)
          select unnest(${[...articles]}::text[])
          on conflict (article) do nothing returning article`;
        return first ? [] : added.map((row) => row.article);
      });
    },
    /** Gives claimed articles back when their mail was refused. */
    async releaseArticles(articles: readonly string[]) {
      await sql`delete from announced_articles
        where article = any(${[...articles]}::text[])`;
    },
    /**
     * Whether scans run: a worker that can scan checked in within the last
     * three minutes. False while every worker lacks its AI key or is down.
     */
    async scanningAvailable() {
      const [row] = await sql<{ available: boolean }[]>`
        select exists (select 1 from worker_heartbeats
          where scanning and seen_at > now() - interval '3 minutes') as available`;
      return row?.available ?? false;
    },
    async pruneExpiredPrivateData() {
      const [counts] = await sql<
        {
          sessions: number;
          verifications: number;
          authLimits: number;
          scanLimits: number;
          scanRewards: number;
        }[]
      >`
        with expired_sessions as (
          delete from session where id in (
            select id from session where "expiresAt" <= now()
            order by "expiresAt" limit 500 for update skip locked
          ) returning id
        ),
        expired_verifications as (
          delete from verification where id in (
            select id from verification where "expiresAt" <= now()
            order by "expiresAt" limit 500 for update skip locked
          ) returning id
        ),
        expired_auth_limits as (
          delete from "rateLimit" where id in (
            select id from "rateLimit"
            where "lastRequest" < extract(epoch from now() - interval '24 hours') * 1000
            order by "lastRequest" limit 500 for update skip locked
          ) returning id
        ),
        expired_scan_limits as (
          delete from scan_request_limits where bucket in (
            select bucket from scan_request_limits
            where hour < case when bucket like 'daily:%'
              then date_trunc('day', now(), 'UTC') - interval '1 day'
              else date_trunc('hour', now()) - interval '1 hour' end
            order by hour limit 500 for update skip locked
          ) returning bucket
        ),
        abandoned_reward_offers as (
          delete from report_reward_offers where id in (
            select id from report_reward_offers
            where (state = 'pending' and created_at < now() - interval '1 day')
              or (offer = 'scan' and coalesce(completed_at, created_at) < now() - interval '2 days')
            order by created_at limit 500 for update skip locked
          )
        ),
        expired_scan_rewards as (
          delete from scan_reward_grants where id in (
            select id from scan_reward_grants where expires_at <= now()
            order by expires_at limit 500 for update skip locked
          ) returning id
        )
        select (select count(*) from expired_sessions)::int as sessions,
          (select count(*) from expired_verifications)::int as verifications,
          (select count(*) from expired_auth_limits)::int as "authLimits",
          (select count(*) from expired_scan_limits)::int as "scanLimits",
          (select count(*) from expired_scan_rewards)::int as "scanRewards"`;
      return {
        ...counts,
        scanArtifacts: await postgresScanArtifacts(sql).pruneExpired(),
      };
    },
    async scanRequestAdmission(
      client: string | null,
      daily: string | null = null,
    ) {
      return sql
        .begin(async (tx) => {
          await debitScanRequest(tx, client, daily);
          return "allowed" as const;
        })
        .catch((error: unknown) => {
          if (error instanceof ScanRequestLimitReached) return error.window;
          throw error;
        });
    },
    async dueWatchlistDomains() {
      const rows = await sql<{ domain: string }[]>`
        select w.domain
        from watchlists w
        where w.document_alerts
          and exists (select 1 from subscriptions s where s.user_id = w.user_id
            and s.access_until > now() and s.status in ('active','canceled','past_due'))
          and not exists (select 1 from scans s where s.domain = w.domain
            and (s.state in ('queued','fetching') or s.requested_at > now() - interval '7 days'))
        group by w.domain
        order by min(w.created_at), w.domain
        limit 3`;
      return rows.map((row) => row.domain);
    },
    /** The most requested sites rescan weekly for free. */
    async dueMonitoredDomains() {
      const rows = await sql<{ domain: string }[]>`
        with popular as (
          select domain from scans
          where requested_at > now() - interval '30 days'
            and report->'demo' = 'false'::jsonb
          group by domain order by count(*) desc, domain
          limit ${freeRescanSites}
        )
        select p.domain from popular p
        where not exists (select 1 from scans s where s.domain = p.domain
          and (s.state in ('queued','fetching') or s.requested_at > now() - interval '7 days'))
          and exists (select 1 from scans s where s.domain = p.domain
            and s.state in ('completed','partially_completed'))
        order by p.domain limit 3`;
      return rows.map((row) => row.domain);
    },
    /**
     * Runs the watches that are due. Each recheck is paid when it runs; when
     * the site already has a fresh scan, nobody pays and the watch moves on.
     * A watch that cannot pay stops.
     */
    async runDueWatches(limit = 20) {
      const due = await sql<{ user_id: string; domain: string }[]>`
        select user_id, domain from site_monitors
        where next_check_at <= now()
        order by next_check_at limit ${limit}`;
      const counts = { charged: 0, fresh: 0, stopped: 0, waiting: 0 };
      for (const row of due) {
        const outcome = await sql
          .begin(async (tx) => {
            const [watch] = await tx<
              {
                schedule: unknown;
                next_check_at: Date;
                charged_at: Date | null;
              }[]
            >`select schedule, next_check_at, charged_at from site_monitors
            where user_id = ${row.user_id} and domain = ${row.domain}
              and next_check_at <= now() for update skip locked`;
            if (!watch) return "waiting" as const;
            const parsed = watchSchedule.safeParse(watch.schedule);
            const schedule = parsed.success
              ? parsed.data
              : ({ kind: "days", days: 1 } as const);
            const next =
              nextWatchCheck(schedule, new Date()) ??
              new Date(Date.now() + 24 * 60 * 60 * 1000);
            const freshHours = watchFreshWindowHours(schedule);
            const [fresh] =
              await tx`select 1 from scans where domain = ${row.domain}
            and (state in ('queued','fetching')
              or requested_at > now() - make_interval(secs => ${Math.round(freshHours * 3600)}))
            limit 1`;
            // The first check of a new watch is always paid: the watcher
            // gets a report of their own, not someone else's for free.
            const pay = !fresh || !watch.charged_at;
            if (pay) {
              const debit = await applyReportPoints(tx, {
                userId: row.user_id,
                delta: -watchCheckCost,
                operation: "site_monitor",
                referenceId: watchCheckReference(
                  row.user_id,
                  row.domain,
                  watch.next_check_at,
                ),
              });
              if (debit === "insufficient") {
                await tx`delete from site_monitors
                where user_id = ${row.user_id} and domain = ${row.domain}`;
                await tx`insert into watch_events(user_id, domain, kind, schedule)
                values(${row.user_id}, ${row.domain}, 'stopped_insufficient',
                  ${JSON.stringify(schedule)}::text::jsonb)`;
                return "stopped" as const;
              }
              const queued = await tx.savepoint((sp) =>
                enqueueScan(sp, row.domain, "monitor"),
              );
              // Queue full: undo the charge and try again on the next round.
              if (queued.code !== "accepted") throw new WatchRetry();
            }
            await tx`update site_monitors set next_check_at = ${next.toISOString()},
              charged_at = case when ${pay}::boolean then now() else charged_at end
            where user_id = ${row.user_id} and domain = ${row.domain}`;
            return pay ? ("charged" as const) : ("fresh" as const);
          })
          .catch((error: unknown) => {
            if (error instanceof WatchRetry) return "waiting" as const;
            throw error;
          });
        counts[outcome]++;
      }
      return counts;
    },
    /**
     * Start a watch, or change its schedule. The first check of a new watch
     * runs right away and is paid even when the site was scanned recently.
     */
    async startMonitoring(
      userId: string,
      input: string,
      schedule: WatchSchedule,
    ) {
      const host = domain.parse(input);
      const parsed = watchSchedule.parse(schedule);
      if (watchScheduleError(parsed)) return "schedule" as const;
      return sql.begin(async (tx) => {
        const [account] = await tx<{ balance: number }[]>`
          select balance from report_point_accounts where user_id = ${userId}`;
        const [existing] = await tx`select 1 from site_monitors
          where user_id = ${userId} and domain = ${host} for update`;
        if (!existing && Number(account?.balance ?? 0) < watchCheckCost)
          return "insufficient" as const;
        await tx`insert into domains(name) values(${host}) on conflict do nothing`;
        if (existing) {
          const next = nextWatchCheck(parsed, new Date());
          await tx`update site_monitors set schedule = ${JSON.stringify(parsed)}::text::jsonb,
            next_check_at = least(next_check_at, ${next?.toISOString() ?? new Date().toISOString()})
            where user_id = ${userId} and domain = ${host}`;
        } else
          await tx`insert into site_monitors(user_id, domain, schedule, next_check_at)
            values(${userId}, ${host}, ${JSON.stringify(parsed)}::text::jsonb, now())`;
        return "monitoring" as const;
      });
    },
    async stopMonitoring(userId: string, input: string) {
      await sql`delete from site_monitors where user_id = ${userId}
        and domain = ${domain.parse(input)}`;
    },
    /**
     * The watch on a site, if any: its schedule, next check, and when it
     * started. A watch opens only scans completed at or after `since`.
     */
    async monitorFor(userId: string, input: string) {
      const [row] = await sql<
        { schedule: unknown; next_check_at: Date; created_at: Date }[]
      >`
        select schedule, next_check_at, created_at from site_monitors
        where user_id = ${userId} and domain = ${domain.parse(input)}`;
      if (!row) return null;
      const parsed = watchSchedule.safeParse(row.schedule);
      return {
        schedule: parsed.success
          ? parsed.data
          : ({ kind: "days", days: 1 } as const),
        // The driver hands raw queries' timestamps over as text.
        nextCheckAt: new Date(row.next_check_at),
        since: new Date(row.created_at),
      };
    },
    async listMonitors(userId: string) {
      const rows = await sql<{ domain: string }[]>`
        select domain from site_monitors
        where user_id = ${userId} order by created_at desc, domain`;
      return rows.map((row) => row.domain);
    },
    /**
     * Watches that stopped for lack of points in the last 30 days and were
     * not started again, newest first.
     */
    async stoppedWatches(userId: string) {
      const rows = await sql<
        { domain: string; schedule: unknown; created_at: Date }[]
      >`
        select * from (
          select distinct on (e.domain) e.domain, e.schedule, e.created_at
          from watch_events e
          where e.user_id = ${userId} and e.kind = 'stopped_insufficient'
            and e.created_at > now() - interval '30 days'
            and not exists (select 1 from site_monitors m
              where m.user_id = e.user_id and m.domain = e.domain)
          order by e.domain, e.created_at desc
        ) stopped order by created_at desc, domain`;
      return rows.map((row) => {
        const parsed = watchSchedule.safeParse(row.schedule);
        return {
          domain: row.domain,
          schedule: parsed.success
            ? parsed.data
            : ({ kind: "days", days: 7 } as const),
          stoppedAt: new Date(row.created_at),
        };
      });
    },
    async listWatches(userId: string) {
      const rows = await sql<
        { domain: string; schedule: unknown; next_check_at: Date }[]
      >`select domain, schedule, next_check_at from site_monitors
        where user_id = ${userId} order by created_at desc, domain`;
      return rows.map((row) => {
        const parsed = watchSchedule.safeParse(row.schedule);
        return {
          domain: row.domain,
          schedule: parsed.success
            ? parsed.data
            : ({ kind: "days", days: 1 } as const),
          nextCheckAt: new Date(row.next_check_at),
        };
      });
    },
    async enqueue(
      input: string,
      source: "manual" | "watchlist" | "monitor" = "manual",
      priorityUserId?: string,
    ) {
      const result = await sql.begin((tx) =>
        enqueueScan(tx, input, source, priorityUserId),
      );
      return result.code === "accepted" ? result.id : null;
    },
    async requestScan(
      input: string,
      client: string | null,
      daily: string | null,
      priorityUserId?: string,
    ) {
      try {
        return await sql.begin((tx) =>
          enqueueScan(tx, input, "manual", priorityUserId, {
            client,
            daily,
          }),
        );
      } catch (error) {
        if (error instanceof ScanRequestLimitReached)
          return {
            code: error.window === "day" ? "daily_limit" : "hourly_limit",
          } as const;
        throw error;
      }
    },
    async claim() {
      const owner = randomUUID();
      return sql.begin(async (tx) => {
        const [row] = await tx<
          {
            id: string;
            domain: string;
            attempts: number;
            uploadId: string | null;
          }[]
        >`
          select s.id, s.domain, j.attempts, j.upload_id as "uploadId"
          from scan_jobs j join scans s on s.id = j.scan_id
          where j.lease_until is null or j.lease_until < now()
          order by case
            when j.boosted then -1
            when s.requested_at <= now() - interval '10 minutes' then 0
            when j.priority then 1
            when exists (
              select 1 from scans published where published.domain = s.domain
                and published.state in ('completed', 'partially_completed')
                and published.report->'demo' = 'false'::jsonb
            ) then 3
            else 2
          end, s.requested_at, s.id
          limit 1 for update of j skip locked`;
        if (!row) return null;
        if (row.attempts >= 3) {
          await tx`update scans set state = 'failed' where id = ${row.id}`;
          await tx`delete from scan_jobs where scan_id = ${row.id}`;
          await refundFailedApiScan(tx, row.id);
          await refundApiPointScan(tx, row.id);
          await refundPointRefresh(tx, row.id);
          await refundGuestScan(tx, row.id);
          return null;
        }
        await tx`update scan_jobs set lease_until = now() + interval '60 seconds',
          owner = ${owner}, attempts = attempts + 1, stages = array['homepage'] where scan_id = ${row.id}`;
        await tx`update scans set state = 'fetching' where id = ${row.id}`;
        return { ...row, owner, attempts: row.attempts + 1 };
      });
    },
    /**
     * Puts a claimed scan back in line as if it had not been tried, for a
     * stop that has nothing to do with the site (no AI credits left).
     */
    async releaseScan(id: string, owner: string) {
      return sql.begin(async (tx) => {
        const [job] = await tx`update scan_jobs set owner = null, stages = '{}',
          lease_until = null, attempts = greatest(attempts - 1, 0)
          where scan_id = ${id} and owner = ${owner} and lease_until > now()
          returning scan_id`;
        if (!job) return false;
        await tx`update scans set state = 'queued' where id = ${id}`;
        return true;
      });
    },
    /** Whether a site already has a published report. */
    async hasPublishedReport(host: string) {
      const [row] = await sql<{ published: boolean }[]>`
        select exists (select 1 from scans where domain = ${host}
          and state in ('completed', 'partially_completed')
          and report->'demo' = 'false'::jsonb) as published`;
      return row?.published ?? false;
    },
    async retryScan(id: string, owner: string) {
      return sql.begin(async (tx) => {
        const [job] = await tx`update scan_jobs set owner = null, stages = '{}',
          lease_until = now() + case when attempts = 1 then interval '30 seconds' else interval '2 minutes' end
          where scan_id = ${id} and owner = ${owner} and lease_until > now() and attempts < 3
          returning scan_id`;
        if (!job) return false;
        await tx`update scans set state = 'queued' where id = ${id}`;
        return true;
      });
    },
    /**
     * Stores a browser-collected scan. It is queued for publication once a
     * second person's upload for the same site agrees (or at once when
     * `single` is set, for local development).
     */
    async submitBrowserScan(
      userId: string,
      upload: BrowserScanUpload,
      single = false,
    ) {
      return sql.begin((tx) => submitBrowserScanTx(tx, userId, upload, single));
    },
    async browserScanUpload(scanId: string) {
      const [row] = await sql<{ payload: unknown }[]>`
        select u.payload from scan_jobs j join browser_scan_uploads u on u.id = j.upload_id
        where j.scan_id = ${scanId}`;
      return row ? browserScanUpload.parse(row.payload) : undefined;
    },
    /** The next site that blocks the server and still needs this person's browser. */
    async nextBrowserScan(userId: string) {
      const [row] = await sql<{ domain: string }[]>`
        select s.domain from scans s
        where s.failure = 'blocked'
          and s.requested_at = (select max(requested_at) from scans x where x.domain = s.domain)
          and not exists (select 1 from browser_scan_uploads u
            where u.domain = s.domain and u.user_id = ${userId}
              and u.created_at > now() - interval '7 days')
        order by s.requested_at limit 1`;
      return row?.domain;
    },
    /** Browser-queue state for a site whose latest scan was blocked. */
    async browserScanStatus(host: string) {
      const [row] = await sql<{ pending: number }[]>`
        select count(*)::int as pending from browser_scan_uploads
        where domain = ${siteDomain.parse(host)} and scan_id is null
          and created_at > now() - interval '7 days'`;
      return { pendingUploads: row?.pending ?? 0 };
    },
    /** 1 = next to start. Uses the same order as claim(); running scans are not counted. */
    async queuePosition(id: string) {
      const [row] = await sql<{ position: number }[]>`
        with waiting as (
          select s.id, row_number() over (order by case
            when j.boosted then -1
            when s.requested_at <= now() - interval '10 minutes' then 0
            when j.priority then 1
            when exists (
              select 1 from scans published where published.domain = s.domain
                and published.state in ('completed', 'partially_completed')
                and published.report->'demo' = 'false'::jsonb
            ) then 3
            else 2
          end, s.requested_at, s.id)::int as position
          from scan_jobs j join scans s on s.id = j.scan_id
          where not (j.owner is not null and j.lease_until > now())
        )
        select position from waiting where id = ${id}`;
      return row?.position ?? null;
    },
    /** Spend points to move a waiting scan to the front of the queue. */
    async boostScan(userId: string, scanId: string, pro = false) {
      return sql.begin(async (tx) => {
        await tx`select id from "user" where id = ${userId} for update`;
        const [job] = await tx<{ boosted: boolean; running: boolean }[]>`
          select boosted, (owner is not null and lease_until > now()) as running
          from scan_jobs where scan_id = ${scanId} for update`;
        if (!job || job.running) return "not_waiting" as const;
        if (job.boosted) return "already_boosted" as const;
        if (pro) {
          const [used] = await tx<{ count: number }[]>`
            select count(*)::int as count from pro_queue_boosts
            where user_id = ${userId} and created_at >= date_trunc('month', now())`;
          if ((used?.count ?? 0) < proMonthlyBoosts) {
            await tx`insert into pro_queue_boosts(scan_id, user_id) values(${scanId}, ${userId})`;
            await tx`update scan_jobs set boosted = true where scan_id = ${scanId}`;
            return "boosted" as const;
          }
        }
        const debit = await applyReportPoints(tx, {
          userId,
          delta: -queueBoostCost,
          operation: "queue_boost",
          referenceId: scanId,
        });
        if (debit === "insufficient") return "insufficient" as const;
        await tx`update scan_jobs set boosted = true where scan_id = ${scanId}`;
        return "boosted" as const;
      });
    },
    async activeScanStages(id: string) {
      const [job] = await sql`select stages from scan_jobs where scan_id = ${id}
        and owner is not null and lease_until > now()`;
      return scanStage.array().parse(job?.stages ?? []);
    },
    async renewScanLease(id: string, owner: string, stage?: ScanStage) {
      const [job] =
        await sql`update scan_jobs set lease_until = now() + interval '60 seconds',
          stages = case when ${stage ?? null}::text is null or ${stage ?? null}::text = any(stages)
            then stages else array_append(stages, ${stage ?? null}::text) end
        where scan_id = ${id} and owner = ${owner} and lease_until > now()
        returning scan_id`;
      return Boolean(job);
    },
    async cachedAnalysis(hash: string): Promise<unknown> {
      const [row] =
        await sql`select a.result from scan_analyses a join scans s on s.id = a.scan_id
          where a.input_hash = ${hash} order by s.requested_at desc, a.scan_id desc limit 1`;
      return row?.result;
    },
    async policyReviewSource(id: string, host: string) {
      const [row] =
        await sql`select s.report, a.result from scans s join scan_analyses a on a.scan_id = s.id
        where s.id = ${id} and s.domain = ${domain.parse(host)}
        and s.state in ('completed','partially_completed') and s.report->'demo' = 'false'::jsonb`;
      if (!row)
        throw new Error("Published report with a saved analysis required.");
      return {
        report: scanReport.parse(row.report),
        output: row.result.output as unknown,
      };
    },
    async savePolicySummaryAddendum(id: string, host: string, input: unknown) {
      const addendum = policySummaryAddendum.parse(input);
      const name = domain.parse(host);
      return sql.begin(async (tx) => {
        const [row] =
          await tx`select report from scans where id=${id} and domain=${name}
          and state in ('completed','partially_completed') and report->'demo' = 'false'::jsonb for update`;
        if (!row) throw new Error("Published report required.");
        const report = scanReport.parse(row.report);
        if (report.id !== id || report.domain !== name)
          throw new Error("Report identity mismatch.");
        if (report.policySummaryAddendum) return "already reviewed" as const;
        if (report.policyBrief?.length || report.policyClaims?.length)
          throw new Error("This report already has published policy analysis.");
        for (const item of addendum.items) {
          const source = report.evidence.find(
            (e) => e.id === item.source && e.scanId === id,
          );
          if (
            source?.kind !== "declared_first_party" ||
            source.observation?.type !== "policy_section" ||
            source.observation.vendorListing ||
            source.observation.topic !== item.topic ||
            !source.excerpt.includes(item.quote)
          )
            throw new Error(
              "Summary citation does not match this scan's policy section.",
            );
        }
        await tx`update scans set report=jsonb_set(report,'{policySummaryAddendum}',${JSON.stringify(addendum)}::text::jsonb) where id=${id}`;
        return "saved" as const;
      });
    },
    async correctQuietVisitRating(id: string, host: string, apply = false) {
      const name = domain.parse(host);
      return sql.begin(async (tx) => {
        const [row] =
          await tx`select report from scans where id = ${id} and domain = ${name}
          and state = 'completed' and report->'demo' = 'false'::jsonb for update`;
        if (!row) throw new Error("Completed real report not found.");
        const report = scanReport.parse(row.report);
        if (
          report.id !== id ||
          report.domain !== name ||
          report.partial ||
          !report.scoring ||
          report.scoring.rulesRevision !== "contextual-practices-1" ||
          report.scoring.score !== null
        )
          throw new Error("This report is outside the quiet-visit correction.");
        if (report.scoringCorrection)
          return {
            status: "already corrected",
            score: report.scoringCorrection.result.score,
          };
        const result = calculateScore(report);
        const ratings = result.practiceAssessment?.ratings;
        if (
          result.rulesRevision !== contextualRulesRevision ||
          result.score !== 80 ||
          !ratings?.length ||
          !ratings.every(
            (r) =>
              r.score === 80 &&
              report.dataPractices?.some(
                (p) =>
                  p.factId === r.factId && p.operation === "observed_visit",
              ),
          )
        )
          throw new Error(
            "The stored evidence does not qualify for the correction.",
          );
        if (apply) {
          const correction = {
            correctedAt: new Date().toISOString(),
            reason:
              "Equivalent empty observations on the selected pages now receive the same treatment, including pages omitted from individual AI review. The rating covers the measured default visits.",
            result,
          };
          await tx`update scans set report = jsonb_set(report,'{scoringCorrection}',${JSON.stringify(correction)}::text::jsonb)
            where id = ${id} and domain = ${name}`;
        }
        return {
          status: apply ? "corrected" : "eligible",
          score: result.score,
          coverage: result.practiceAssessment?.coverage,
        };
      });
    },
    async correctPolicyCoverage(id: string, host: string, apply = false) {
      const name = domain.parse(host);
      return sql.begin(async (tx) => {
        const [row] =
          await tx`select report from scans where id = ${id} and domain = ${name}
          and state = 'completed' for update`;
        const report = scanReport.parse(row?.report);
        const previous = report.acceptAllScoring;
        if (
          report.id !== id ||
          report.domain !== name ||
          report.demo ||
          report.partial ||
          !previous ||
          previous.rulesRevision !== "contextual-practices-3" ||
          previous.score !== null
        )
          throw new Error(
            "This scan is outside the policy coverage correction.",
          );
        if (report.scoringCorrection) {
          if (
            report.scoringCorrection.accepted?.rulesRevision !==
            contextualRulesRevision
          )
            throw new Error("This scan already has a different correction.");
          return {
            status: "already corrected",
            score: report.scoringCorrection.accepted.score,
          };
        }
        const accepted = calculateAcceptAllScore(report);
        if (
          accepted?.score == null ||
          accepted.rulesRevision !== contextualRulesRevision ||
          !accepted.practiceAssessment?.ratings.length ||
          JSON.stringify(
            accepted.practiceAssessment.ratings.map((r) => [r.factId, r.score]),
          ) !==
            JSON.stringify(
              previous.practiceAssessment?.ratings.map((r) => [
                r.factId,
                r.score,
              ]),
            )
        )
          throw new Error(
            "The stored practice ratings do not support this correction.",
          );
        if (apply) {
          const correction = {
            correctedAt: new Date().toISOString(),
            reason:
              "The original coverage check overlooked a cited structured policy finding outside the short summary. The corrected ratings use the same browser visits and policy sources.",
            result: calculateScore(report),
            rejected: calculateRejectScore(report),
            accepted,
          };
          await tx`update scans set report = jsonb_set(report,'{scoringCorrection}',${JSON.stringify(correction)}::text::jsonb)
            where id = ${id} and domain = ${name}`;
        }
        return {
          status: apply ? "corrected" : "eligible",
          score: accepted.score,
        };
      });
    },
    async reviewUnratedCapture(id: string, host: string, apply = false) {
      const name = domain.parse(host);
      return sql.begin(async (tx) => {
        const [row] = await tx`select id, report from scans where domain=${name}
          and state in ('completed','partially_completed') and report->'demo'='false'::jsonb
          order by requested_at desc, id desc limit 1 for update`;
        if (row?.id !== id)
          throw new Error("Expected the current published scan.");
        const report = scanReport.parse(row.report);
        if (report.id !== id || report.domain !== name)
          throw new Error("Report identity mismatch.");
        const before = evaluateHeadline(report);
        if (
          report.scoringCorrection?.result.rulesRevision ===
          contextualRulesRevision
        )
          return { status: "already reviewed", score: before.rating.score };
        if (
          before.rating.score !== null ||
          !report.dataPractices ||
          report.scoring?.rulesRevision !== "contextual-practices-4" ||
          report.scoringCorrection
        )
          throw new Error(
            "Expected an unrated contextual capture without a previous correction.",
          );
        const correction = {
          correctedAt: new Date().toISOString(),
          reason:
            "The saved browser and policy evidence was reassessed under updated rules for named cookies and visits without an optional consent choice.",
          result: calculateScore(report),
          accepted: calculateAcceptAllScore(report),
          rejected: calculateRejectScore(report),
        };
        const after = evaluateHeadline({
          ...report,
          scoringCorrection: correction,
        });
        const newAssessments = [
          [report.scoring, correction.result],
          [report.acceptAllScoring, correction.accepted],
          [report.rejectedScoring, correction.rejected],
        ].some(
          ([previous, next]) =>
            !isDeepStrictEqual(
              previous?.practiceAssessment?.ratings,
              next?.practiceAssessment?.ratings,
            ),
        );
        if (after.rating.score === null && !newAssessments)
          return { status: "insufficient evidence", score: null };
        if (apply)
          await tx`update scans set report=jsonb_set(report,'{scoringCorrection}',${JSON.stringify(correction)}::text::jsonb) where id=${id}`;
        return {
          status: apply ? "corrected" : "eligible",
          score: after.rating.score,
          scenario: after.scenario,
          rulesRevision: after.rating.rulesRevision,
        };
      });
    },
    /**
     * Re-dates the recipients of stored scoring v2 inventories from each
     * report's own evidence (contextual-practices-11: "before choice" only on
     * before-choice evidence) and recalculates the stored ratings. The
     * classifications stay; no model runs. Writes only with apply.
     */
    async refreshInventoryPhases(apply = false) {
      const rows = await sql<{ id: string; domain: string; report: unknown }[]>`
        select id, domain, report from scans
        where state in ('completed','partially_completed')
          and report->'demo' = 'false'::jsonb and report ? 'storageInventory'
        order by domain, requested_at desc, id desc`;
      const seen = new Set<string>();
      const changes = [];
      for (const row of rows) {
        const latest = !seen.has(row.domain);
        seen.add(row.domain);
        const parsed = scanReport.safeParse(row.report);
        const stored = parsed.success && parsed.data.storageInventory;
        if (!stored || parsed.data.id !== row.id) continue;
        const report = parsed.data;
        const inventory = refreshRecipientPhases(report, stored);
        if (isDeepStrictEqual(inventory, stored)) continue;
        const next = { ...report, storageInventory: inventory };
        const beforeChoice = (r: typeof report) =>
          r.storageInventory?.classifications.length
            ? (inventoryRating(r, "default")?.score ?? null)
            : null;
        const [was, now] = [evaluateHeadline(report), evaluateHeadline(next)];
        changes.push({
          domain: row.domain,
          scanId: row.id,
          latest,
          redated: inventory.recipients.filter(
            (r, i) =>
              !isDeepStrictEqual(r.phases, stored.recipients[i]?.phases),
          ).length,
          headline: { before: was.rating.score, after: now.rating.score },
          scenario: now.scenario,
          beforeChoice: {
            before: beforeChoice(report),
            after: beforeChoice(next),
          },
          verdict: { before: was.rating.verdict, after: now.rating.verdict },
        });
        if (!apply) continue;
        next.scoring = calculateScore(next);
        next.acceptAllScoring = calculateAcceptAllScore(next);
        next.rejectedScoring = calculateRejectScore(next);
        if (next.collectedBy === "visitor_browser")
          for (const rating of [
            next.scoring,
            next.acceptAllScoring,
            next.rejectedScoring,
          ])
            if (rating?.score != null && rating.score > visitorOnlyMaxScore) {
              rating.score = visitorOnlyMaxScore;
              rating.grade = gradeForScore(visitorOnlyMaxScore);
            }
        // Undefined ratings drop out of the JSON, as in finish().
        const saved = JSON.stringify({
          ...(row.report as object),
          storageInventory: inventory,
          scoring: next.scoring,
          acceptAllScoring: next.acceptAllScoring,
          rejectedScoring: next.rejectedScoring,
        });
        await sql`update scans set report = ${saved}::text::jsonb
          where id = ${row.id} and domain = ${row.domain}`;
      }
      return { reports: rows.length, changes, applied: apply };
    },
    /**
     * Publishes a report scanned elsewhere (a local worker) as if this
     * database's worker had finished it: it answers a scan already waiting
     * for the site, or adds one, then goes through finish() for scoring,
     * artifacts and alerts.
     */
    async importScan(input: unknown) {
      const parsed = scanReport.safeParse(input);
      if (!parsed.success || parsed.data.demo)
        return { code: "invalid" } as const;
      const source = parsed.data;
      const owner = randomUUID();
      // A retried import of the same report changes nothing.
      const [same] = await sql<{ id: string }[]>`
        select id from scans where domain = ${source.domain}
          and state in ('completed', 'partially_completed')
          and report->>'completedAt' = ${source.completedAt} limit 1`;
      if (same) return { code: "imported", id: same.id } as const;
      let created = false;
      const id = await sql.begin(async (tx) => {
        await tx`insert into domains(name) values(${source.domain}) on conflict do nothing`;
        await tx`select name from domains where name = ${source.domain} for update`;
        const [waiting] = await tx<{ id: string }[]>`
          select s.id from scans s join scan_jobs j on j.scan_id = s.id
          where s.domain = ${source.domain} and s.state = 'queued'
            and not (j.owner is not null and j.lease_until > now())
          order by s.requested_at limit 1`;
        const scanId = waiting?.id ?? randomUUID();
        if (!waiting) {
          created = true;
          await tx`insert into scans(id, domain, state) values(${scanId}, ${source.domain}, 'queued')`;
          await tx`insert into scan_jobs(scan_id) values(${scanId})`;
        }
        await tx`update scan_jobs set owner = ${owner}, lease_until = now() + interval '5 minutes'
          where scan_id = ${scanId}`;
        return scanId;
      });
      // The report and its evidence carry the local scan's id.
      const report = JSON.parse(
        JSON.stringify(source).replaceAll(source.id, id),
      ) as unknown;
      const finished = await this.finish(id, owner, report).catch(() => false);
      if (finished) return { code: "imported", id } as const;
      // Leave nothing half-done: drop a scan this import added, or hand a
      // waiting one back to the queue.
      if (created) await sql`delete from scans where id = ${id}`;
      else
        await sql`update scan_jobs set owner = null, lease_until = null
          where scan_id = ${id} and owner = ${owner}`;
      return { code: "failed" } as const;
    },
    async finish(
      id: string,
      owner: string,
      input: unknown,
      analysis?: { hash: string; result: object },
      failure?: "blocked",
    ) {
      const report = input === null ? null : scanReport.parse(input);
      if (report) {
        if (report.id !== id)
          throw new Error("Report does not belong to this scan");
        delete report.scoringCorrection;
        delete report.policySummaryAddendum;
        if (!report.demo) report.dataPractices ??= [];
        report.scoring = calculateScore(report);
        report.acceptAllScoring = calculateAcceptAllScore(report);
        report.rejectedScoring = calculateRejectScore(report);
        // Measured only in visitors' browsers (the site blocks DataDeal's
        // own scanner): it can't reach the top grade.
        if (report.collectedBy === "visitor_browser")
          for (const rating of [
            report.scoring,
            report.acceptAllScoring,
            report.rejectedScoring,
          ])
            if (
              rating &&
              rating.score !== null &&
              rating.score > visitorOnlyMaxScore
            ) {
              rating.score = visitorOnlyMaxScore;
              rating.grade = gradeForScore(visitorOnlyMaxScore);
            }
      }
      return sql.begin(async (tx) => {
        const [job] =
          await tx`delete from scan_jobs j using scans s where j.scan_id = ${id} and j.owner = ${owner}
          and s.id = j.scan_id and (${report?.domain ?? null}::text is null or s.domain=${report?.domain ?? null})
          and j.lease_until > now() returning j.scan_id`;
        if (!job) return false;
        const state = report
          ? report.partial
            ? "partially_completed"
            : "completed"
          : "failed";
        await tx`update scans set state = ${state}, report = ${report ? JSON.stringify(report) : null}::text::jsonb,
          failure = ${report ? null : (failure ?? null)}
          where id = ${id}`;
        // Volunteers who measured this site alongside the worker.
        await settleVerifyJobs(tx, id, report);
        if (!report || !hasBillableScanEvidence(report)) {
          await refundFailedApiScan(tx, id);
          await refundApiPointScan(tx, id);
          await refundPointRefresh(tx, id);
          await refundGuestScan(tx, id);
        }
        if (report && !report.demo) {
          await postgresScanArtifacts(tx).put(report);
          const [older] = await tx<
            { id: string; report: unknown }[]
          >`select p.id, p.report from scans p join scans s on s.domain=p.domain
            where s.id = ${id} and p.report->>'demo' = 'false'
              and p.state in ('completed','partially_completed')
              and (p.requested_at,p.id) < (s.requested_at,s.id)
            order by p.requested_at desc, p.id desc limit 1`;
          const previous = scanReport.safeParse(older?.report);
          if (
            previous.success &&
            previous.data.id === older.id &&
            previous.data.domain === report.domain
          ) {
            const prior = previous.data;
            const hashes = new Map(
              prior.evidence.flatMap((item) =>
                item.scanId === prior.id && item.url && item.hash
                  ? [[item.url, item.hash] as const]
                  : [],
              ),
            );
            const changed = new Set(
              report.evidence.flatMap((item) => {
                if (item.scanId !== report.id) return [];
                const oldHash = item.url && hashes.get(item.url);
                return item.url && item.hash && oldHash && item.hash !== oldHash
                  ? [item.url]
                  : [];
              }),
            );
            const scoreChanged = acceptAllScoreChange(prior, report);
            if (changed.size || scoreChanged)
              await tx`insert into alerts(scan_id, domain, document_count, score_before, score_after)
              values(${id}, ${report.domain}, ${changed.size}, ${scoreChanged?.before ?? null}, ${scoreChanged?.after ?? null})`;
          }
        }
        if (report && analysis) {
          await tx`insert into scan_analyses(scan_id, input_hash, result)
            values(${id}, ${analysis.hash}, ${JSON.stringify(analysis.result)}::jsonb)`;
        }
        return true;
      });
    },
  };
}
export type { PaperReward } from "./paper-plane";

function rated<
  Row extends { domain: string; scanId: string; snapshot: unknown },
>(rows: Row[]) {
  return rows.flatMap(({ snapshot, ...row }) => {
    const parsed = scanReport.safeParse(snapshot);
    if (!parsed.success) return [];
    const { rating, scenario } = evaluateHeadline(parsed.data);
    return [
      {
        ...row,
        score: rating.score,
        grade: rating.grade,
        headlineScenario: scenario,
        ...(rating.noChoiceEvidence && { noChoiceVisit: true }),
        signals: reportSignals(parsed.data, rating),
      },
    ];
  });
}
