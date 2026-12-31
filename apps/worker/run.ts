import { hostname } from "node:os";
import { recordVisits } from "./visit-evidence";
import { createHash } from "node:crypto";
import {
  practiceAnalysisInput,
  publishDataPractices,
  publishPolicyClaims,
  type EvidenceAnalyzer,
  preferredPolicyEvidenceId,
  promptVersion,
  selectAnalysisEvidence,
  validateCandidates,
} from "@datadeal/ai";
import { setTimeout as delay } from "node:timers/promises";
import { readMetaCookiePolicy } from "./meta-cookie-policy";
import { readDomainOwnership } from "@datadeal/scanner/ownership";
import { alertMailer, connect, type ScanStage } from "@datadeal/database";
import { siteConfig } from "@datadeal/config";
import {
  configuredContentPageLimit,
  isBlockedScanFailure,
  isRetryableScanFailure,
  withBrowserFallback,
  withCapturedPages,
  researchVendorPolicy,
  scan,
} from "@datadeal/scanner";
import { analyzeInventory } from "./inventory-analysis";
import {
  analysisFailure,
  analyzeWithRetry,
  stopsAllScans,
} from "./analysis-retry";
import { consentProblem } from "./consent-problem";
import {
  BrowserStageTimeout,
  browserPageReader,
  browserStageDeadlineMs,
  measureContentPages,
  observeConsentWithCoverage,
  realVisitorLaunchArgs,
  untestedConsentCoverage,
  withBrowserDeadline,
} from "./consent-observation";

/**
 * Runs scans with the given analyzer. With `null` (no API key) scans are
 * paused: the worker keeps pruning expired data but claims no scan jobs and
 * starts no watch or monitor rechecks, so queued scans simply wait.
 */
export async function runWorker(
  analyzer: EvidenceAnalyzer | null,
  { requireBrowser = false }: { requireBrowser?: boolean } = {},
) {
  const site = siteConfig();
  // Local runs may scan deeper (DATADEAL_CONTENT_PAGE_LIMIT, up to 12 pages).
  const pageLimit = configuredContentPageLimit(
    (site.profile === "development" &&
      process.env.DATADEAL_CONTENT_PAGE_LIMIT?.trim()) ||
      String(site.worker.contentPageLimit),
  );
  const compareIdentifiers = site.worker.compareVisitIdentifiers;
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  // The local worker passes its own proxy; the deployed one uses the config.
  const browserProxy =
    (site.profile === "development"
      ? process.env.DATADEAL_BROWSER_PROXY?.trim()
      : undefined) ||
    site.worker.browserProxy ||
    undefined;
  const configuredDomains = process.env.DATADEAL_CONSENT_DOMAINS;
  const consentDomains = new Set(
    (configuredDomains ?? (browserProxy ? "*" : ""))
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  );
  if (requireBrowser && !consentDomains.size) consentDomains.add("*");
  if ((requireBrowser || consentDomains.size) && !browserProxy)
    throw new Error("DATADEAL_BROWSER_PROXY is required for browser scans");
  const launchBrowser =
    browserProxy && consentDomains.size
      ? async () => {
          const { chromium } = await import("playwright");
          return chromium.launch({
            chromiumSandbox: true,
            timeout: 5000,
            proxy: { server: browserProxy, bypass: "<-loopback>" },
            args: realVisitorLaunchArgs,
          });
        }
      : undefined;
  const db = connect(databaseUrl);
  // Alert emails use the account mail transport; without one they are skipped.
  const mailer = alertMailer();
  let stopping = false;
  let nextCleanupAt = 0;
  const workerName = `${hostname()}:${process.pid}`;
  // Set while the AI provider refuses every request (no credits left): scans
  // wait, and one is tried each hour until a request goes through again.
  let providerStopped = false;
  let nextProviderTryAt = 0;
  // Every minute, also while a long scan runs, so the site can say scans
  // are paused only when no worker can scan.
  const beat = () =>
    db
      .workerHeartbeat(
        workerName,
        Boolean(analyzer) && !providerStopped,
        !analyzer
          ? "no_api_key"
          : providerStopped
            ? "provider_limit"
            : undefined,
      )
      .catch(() => undefined);
  void beat();
  setInterval(beat, 60_000).unref();
  let nextMonitoringAt = 0;
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.on(signal, () => {
      stopping = true;
    });

  try {
    await db.checkScanStorage().catch(() => {
      throw new Error(
        "Worker storage is not ready. Check PostgreSQL connectivity and apply all DataDeal migrations.",
      );
    });
    if (launchBrowser) {
      try {
        const browser = await launchBrowser();
        await browser.close();
      } catch {
        throw new Error(
          "Worker browser is not ready. Install Playwright Chromium and its dependencies, and check Chromium sandbox and proxy configuration.",
        );
      }
    }
    console.info(
      JSON.stringify({
        event: "worker_ready",
        identifierComparisonEnabled: compareIdentifiers,
        contentPageLimit: pageLimit,
        browserCoverage: consentDomains.has("*")
          ? "all_public_domains"
          : consentDomains.size
            ? "configured_domains"
            : "disabled",
      }),
    );
    if (!analyzer)
      console.info(
        JSON.stringify({ event: "scans_paused", reason: "no_api_key" }),
      );
    while (!stopping) {
      if (Date.now() >= nextCleanupAt) {
        nextCleanupAt = Date.now() + 60_000;
        try {
          if (
            site.points.rewardedAds.unit ||
            (site.profile !== "production" &&
              site.points.localSampleAds &&
              ["localhost", "127.0.0.1", "[::1]"].includes(
                new URL(databaseUrl).hostname,
              ))
          )
            await db.settleOfflineFlights();
          const counts = await db.pruneExpiredPrivateData();
          if (Object.values(counts).some((count) => count > 0)) {
            console.info(
              JSON.stringify({ event: "expired_data_pruned", ...counts }),
            );
          }
        } catch {
          console.warn(JSON.stringify({ event: "retention_cleanup_failed" }));
        }
      }
      if (!analyzer) {
        // Paused: no rechecks are charged or queued while scans cannot run.
        await delay(1500);
        continue;
      }
      if (providerStopped && Date.now() < nextProviderTryAt) {
        await delay(1500);
        continue;
      }
      if (!providerStopped && Date.now() >= nextMonitoringAt) {
        nextMonitoringAt = Date.now() + 15 * 60_000;
        try {
          for (const domain of await db.dueWatchlistDomains()) {
            if (stopping) break;
            await db.enqueue(domain, "watchlist");
          }
          // Watched sites are rechecked on their own schedule and pay per
          // check. Keep going while full batches come back, so hourly
          // watches do not fall behind (capped per round).
          const watchLimit = 20;
          const watches = { charged: 0, fresh: 0, stopped: 0, waiting: 0 };
          for (let round = 0; round < 20 && !stopping; round++) {
            const batch = await db.runDueWatches(watchLimit);
            for (const key of Object.keys(watches) as (keyof typeof watches)[])
              watches[key] += batch[key];
            const handled = batch.charged + batch.fresh + batch.stopped;
            // Waiting watches (queue full, locked) are retried next time.
            if (handled + batch.waiting < watchLimit || !handled) break;
          }
          if (watches.charged || watches.stopped || watches.fresh)
            console.info(JSON.stringify({ event: "watches_run", ...watches }));
          if (site.worker.freeWeeklyRescans)
            for (const domain of await db.dueMonitoredDomains()) {
              if (stopping) break;
              await db.enqueue(domain, "monitor");
            }
        } catch {
          console.warn(
            JSON.stringify({ event: "watchlist_monitoring_failed" }),
          );
        }
      }
      const job = await db.claim();
      if (!job) {
        // Nothing waits that could show whether requests go through again, and
        // the site takes no new scans while paused: open it for the next one.
        if (providerStopped) {
          providerStopped = false;
          void beat();
        }
        await delay(1500);
        continue;
      }
      const renewLease = async (stage?: ScanStage) => {
        const owned = await db.renewScanLease(job.id, job.owner, stage);
        if (!owned)
          console.warn(
            JSON.stringify({ event: "scan_lease_lost", scanId: job.id }),
          );
        return owned;
      };
      // Keeps the lease alive during a stage that is bounded by its own
      // deadline. Stops when the stage ends; calls `lost` if the lease goes.
      const keepLease = (stage?: ScanStage, lost?: () => void) => {
        const timer = setInterval(() => {
          void renewLease(stage).then(
            (owned) => owned || lost?.(),
            () => undefined,
          );
        }, 20_000);
        timer.unref();
        return () => clearInterval(timer);
      };
      let report: Awaited<ReturnType<typeof scan>>;
      // A site that blocks the scanner, measured in a visitor's browser.
      const upload = job.uploadId
        ? await db.browserScanUpload(job.id)
        : undefined;
      try {
        const run = () =>
          scan(
            job.id,
            job.domain,
            analyzer.selectPrivacyDocuments?.bind(analyzer),
            async (stage) => {
              if (!(await renewLease(stage)))
                throw new Error("Scan lease lost");
            },
            { contentPageLimit: upload ? 1 : pageLimit },
          );
        if (upload) report = await withCapturedPages(upload.pages, run);
        else if (
          launchBrowser &&
          (consentDomains.has("*") || consentDomains.has(job.domain))
        ) {
          // Pages that refuse the plain client are retried in a browser
          // before the site counts as blocked. Browser reads are slower, so
          // the lease is kept alive; every read has its own time limit.
          const reader = browserPageReader(launchBrowser);
          const stopKeepingLease = keepLease();
          try {
            report = await withBrowserFallback(reader.read, run);
          } finally {
            stopKeepingLease();
            await reader.close();
          }
        } else report = await run();
      } catch (error) {
        const retry =
          isRetryableScanFailure(error) &&
          (await db.retryScan(job.id, job.owner));
        const blocked = isBlockedScanFailure(error);
        const failed =
          !retry &&
          (await db.finish(
            job.id,
            job.owner,
            null,
            undefined,
            blocked ? "blocked" : undefined,
          ));
        console.info(
          JSON.stringify({
            event: retry
              ? "scan_retry_queued"
              : failed
                ? "scan_failed"
                : "scan_lease_lost",
            scanId: job.id,
            attempt: job.attempts,
            reason:
              (error as NodeJS.ErrnoException).code ??
              (error instanceof Error ? error.message : "unknown"),
          }),
        );
        continue;
      }
      report.consentCoverage = { ...untestedConsentCoverage };
      if (upload) {
        report.collectedBy = "visitor_browser";
        report.consentCoverage = upload.coverage;
        recordVisits(
          report,
          upload.visits.map(
            ({ scenario, visitedUrl, observation, network }) => ({
              ...observation,
              scenario,
              visitedUrl,
              network,
            }),
          ),
          new URL(upload.homepageUrl),
          job.id,
        );
        report.partial = !(
          upload.visits.some(({ scenario }) => scenario === "default") &&
          report.findings.some(({ rule }) => rule === "policy_available")
        );
      } else if (
        launchBrowser &&
        (consentDomains.has("*") || consentDomains.has(job.domain))
      ) {
        if (!(await renewLease("browser"))) continue;
        // The stage has a hard deadline: a site that hangs the browser
        // (faz.net) gets its browser closed, and the scan goes on with what
        // was measured by then. The lease is kept alive meanwhile and the
        // stage is abandoned at once if it is lost.
        const leaseLost = new AbortController();
        const stopKeepingLease = keepLease("browser", () =>
          leaseLost.abort(new Error("Scan lease lost")),
        );
        const scanReport = report;
        try {
          const homepageSource = report.evidence.find(
            (source) =>
              source.observation?.type === "response_cookie_attributes",
          );
          if (!homepageSource?.url)
            throw new Error(
              "Missing final homepage URL for browser observation",
            );
          const homepage = new URL(homepageSource.url);
          await withBrowserDeadline(
            launchBrowser,
            browserStageDeadlineMs(report.pageSample?.pages.length ?? 0),
            leaseLost.signal,
            async (browser, signal) => {
              const report = scanReport;
              const { observations, coverage, banner, consentBanner } =
                await observeConsentWithCoverage(
                  browser,
                  homepage,
                  undefined,
                  compareIdentifiers,
                );
              // Past the deadline the scan has moved on: record nothing.
              if (signal.aborted) return;
              report.consentCoverage = coverage;
              if (consentBanner) report.consentBanner = consentBanner;
              const problem = consentProblem(
                coverage,
                banner,
                homepage,
                consentBanner?.rejectPath,
              );
              report.partial = !(
                observations.some(({ scenario }) => scenario === "default") &&
                report.findings.some(({ rule }) => rule === "policy_available")
              );
              recordVisits(
                report,
                observations.map((visit) => ({
                  ...visit,
                  type: "browser_consent_counts" as const,
                  finalPageKnown: true,
                })),
                homepage,
                job.id,
              );
              if (problem)
                await db
                  .reportScanProblem({
                    scanId: job.id,
                    domain: job.domain,
                    ...problem,
                  })
                  .catch(() => undefined);
              if (
                job.domain === "facebook.com" &&
                observations.some((visit) =>
                  visit.storageSummary.end.cookies.recognized.some(
                    (cookie) =>
                      cookie.site === "facebook.com" &&
                      (cookie.name === "datr" || cookie.name === "sb"),
                  ),
                )
              ) {
                const policy = await readMetaCookiePolicy(browser, job.id);
                if (policy && !signal.aborted) report.evidence.push(policy);
              }
              await measureContentPages(
                browser,
                report,
                homepage,
                async () => !signal.aborted && (await renewLease()),
                compareIdentifiers,
                signal,
              );
              if (!signal.aborted)
                report.completedAt = new Date().toISOString();
            },
          );
        } catch (error) {
          console.warn(
            JSON.stringify({
              event:
                error instanceof BrowserStageTimeout
                  ? "browser_stage_timeout"
                  : "browser_consent_unavailable",
              scanId: job.id,
            }),
          );
        } finally {
          stopKeepingLease();
        }
      }
      if (report && !(await renewLease())) continue;
      let refused = false;
      const analysis = await (async () => {
        if (!report) return undefined;
        const supplied = selectAnalysisEvidence(report.evidence);
        if (!supplied.length) return undefined;
        if (!(await renewLease("analysis"))) return undefined;
        const hash = createHash("sha256")
          .update(
            JSON.stringify({
              model: analyzer.model,
              promptVersion,
              input: practiceAnalysisInput(supplied),
            }),
          )
          .digest("hex");
        const cached = await db.cachedAnalysis(hash);
        if (cached) {
          try {
            const output = validateCandidates(
              (cached as { output?: unknown }).output,
              supplied,
            );
            console.info(
              JSON.stringify({ event: "analysis_cache_hit", scanId: job.id }),
            );
            return {
              hash,
              result: { model: analyzer.model, promptVersion, output },
            };
          } catch {
            console.warn(
              JSON.stringify({
                event: "analysis_cache_invalid",
                scanId: job.id,
              }),
            );
          }
        }
        const candidates = await analyzeWithRetry(
          analyzer,
          supplied,
          () => renewLease("analysis"),
          ({ reason, providerStatus }) =>
            console.warn(
              JSON.stringify({
                event: "analysis_retry",
                scanId: job.id,
                attempt: 2,
                reason,
                providerStatus,
              }),
            ),
        );
        if (!candidates) return undefined;
        const result = validateCandidates(candidates, supplied);
        return {
          hash,
          result: { model: analyzer.model, promptVersion, output: result },
        };
      })().catch((error: unknown) => {
        const { reason, providerStatus } = analysisFailure(error);
        console.warn(
          JSON.stringify({
            event: "analysis_unavailable",
            scanId: job.id,
            reason,
            providerStatus,
          }),
        );
        refused = stopsAllScans({ providerStatus });
        return undefined;
      });
      let unrated = false;
      if (report && analysis) {
        const brief = analysis.result.output.brief;
        if (brief?.length) report.policyBrief = brief;
        const claims = publishPolicyClaims(
          analysis.result.output,
          report.evidence,
          report.id,
        );
        if (claims.length) report.policyClaims = claims;
        report.preferredPolicyEvidenceId = preferredPolicyEvidenceId(
          analysis.result.output,
          report.evidence,
          report.id,
        );
      }
      if (report)
        Object.assign(
          report,
          publishDataPractices(report, analysis?.result.output.practices),
        );
      if (report && !refused) {
        // Scoring v2 input, independent of the policy analysis. A failure leaves the report on the previous rules.
        const inventory = await analyzeInventory(
          analyzer,
          report,
          researchVendorPolicy,
          () => renewLease("analysis"),
        ).catch((error: unknown) => {
          const { reason, providerStatus } = analysisFailure(error);
          console.warn(
            JSON.stringify({
              event: "inventory_unavailable",
              scanId: job.id,
              reason,
              providerStatus,
            }),
          );
          refused = stopsAllScans({ providerStatus });
          unrated = true;
          return undefined;
        });
        if (inventory) report.storageInventory = inventory;
        // What kind of site it is, for the insights. Optional like the rest.
        const category =
          refused || unrated
            ? null
            : await analyzer
                .categorize?.(report, AbortSignal.timeout(60_000))
                .catch((error: unknown) => {
                  const { reason, providerStatus } = analysisFailure(error);
                  console.warn(
                    JSON.stringify({
                      event: "category_unavailable",
                      scanId: job.id,
                      reason,
                      providerStatus,
                    }),
                  );
                  return null;
                });
        if (category)
          report.siteCategory = { ...category, model: analyzer.model };
      }
      if (refused) {
        // Publishing now would replace a rated report with an unrated one.
        await db.releaseScan(job.id, job.owner);
        providerStopped = true;
        nextProviderTryAt = Date.now() + 60 * 60_000;
        void beat();
        console.warn(
          JSON.stringify({ event: "scans_paused", reason: "provider_limit" }),
        );
        continue;
      }
      if (providerStopped) {
        providerStopped = false;
        void beat();
      }
      if (!(await renewLease("publication"))) continue;
      // Without the inventory there is no score. Keep the site's last report
      // and refund the scan instead of publishing an unrated one over it.
      if (unrated && (await db.hasPublishedReport(job.domain))) {
        await db.finish(job.id, job.owner, null);
        console.warn(
          JSON.stringify({
            event: "scan_failed",
            scanId: job.id,
            reason: "inventory_unavailable",
          }),
        );
        continue;
      }
      // A report that fails validation fails this job, not the whole worker.
      const published = await db
        .finish(job.id, job.owner, report, analysis)
        .catch(async (error: unknown) => {
          const issues =
            error && typeof error === "object" && "issues" in error
              ? (error.issues as { path: PropertyKey[] }[])
                  .slice(0, 5)
                  .map(({ path }) => path.join("."))
              : undefined;
          console.error(
            JSON.stringify({
              event: "publication_invalid",
              scanId: job.id,
              issues,
            }),
          );
          await db.finish(job.id, job.owner, null).catch(() => undefined);
          return false;
        });
      console.info(
        JSON.stringify({
          event: published ? "scan_finished" : "scan_lease_lost",
          scanId: job.id,
          hasReport: published && report !== null,
        }),
      );
      // Keep the cross-site insights current. Never fails the scan.
      if (published && report && !report.demo) {
        await db.refreshSiteFacts().catch(() => undefined);
        // Group new vendor names by company ("Google Tag Manager" → Google),
        // then rebuild the sites that name them. Never fails the scan.
        await (async () => {
          const vendors = await db.ungroupedVendors();
          if (!vendors.length || !analyzer.groupVendors) return;
          const companies = await analyzer.groupVendors(
            vendors,
            AbortSignal.timeout(90_000),
          );
          await db.setVendorCompanies(companies, analyzer.model);
          await db.refreshSiteFacts();
        })().catch((error: unknown) => {
          const { reason, providerStatus } = analysisFailure(error);
          console.warn(
            JSON.stringify({
              event: "vendor_grouping_unavailable",
              scanId: job.id,
              reason,
              providerStatus,
            }),
          );
        });
        // Read who runs the outside domains from their certificates and
        // redirects, then regroup the sites. Never fails the scan.
        await (async () => {
          const pending = await db.unreadOwnership(40);
          if (!pending.length) return;
          const signal = AbortSignal.timeout(120_000);
          const facts = [];
          for (let i = 0; i < pending.length; i += 8) {
            const batch = await Promise.all(
              pending
                .slice(i, i + 8)
                .map(({ domain, hosts }) =>
                  readDomainOwnership(domain, hosts ?? [], signal),
                ),
            );
            // A read cut short by the deadline proves nothing: keep it unread.
            if (signal.aborted) break;
            facts.push(...batch);
          }
          await db.setDomainOwnership(facts);
          await db.refreshSiteFacts();
        })().catch((error: unknown) => {
          console.warn(
            JSON.stringify({
              event: "domain_ownership_unavailable",
              scanId: job.id,
              reason: error instanceof Error ? error.message : String(error),
            }),
          );
        });
      }
      // Tell watchers what changed. Mail problems never fail the scan.
      if (published && mailer && report && !report.demo)
        await db
          .sendScanAlerts(job.id, mailer)
          .then((sent) => {
            if (sent.sent || sent.failed)
              console.info(
                JSON.stringify({
                  event: "scan_alerts_sent",
                  scanId: job.id,
                  ...sent,
                }),
              );
          })
          .catch(() =>
            console.warn(
              JSON.stringify({ event: "scan_alerts_failed", scanId: job.id }),
            ),
          );
    }
  } finally {
    await db.close();
  }
}
