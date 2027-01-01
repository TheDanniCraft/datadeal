import { defaultRefreshPointCost } from "@datadeal/contracts/paper-plane";
import { siteConfig } from "@datadeal/config";
import { Suspense } from "react";
import {
  defaultReportPointCost,
  pastReportPointCost,
  proIncludedWatches,
} from "@datadeal/contracts/paper-plane";
import { RewardFromQuery } from "../../rewards/reward-modal";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";

import { auth } from "../../../lib/auth";
import { notFound, permanentRedirect } from "next/navigation";
import {
  domain,
  outsideDomainsCapped,
  scanReport,
  siteDomain,
} from "@datadeal/contracts";
import { database, demoMode, lookup } from "../../../lib/reports";
import { StructuredData, breadcrumbs } from "../../structured-data";
import { ReportContent } from "./report-content";
import { ReportProblem, ReportTrust } from "./report-trust";
import { PdfDownload } from "./pdf-download";
import { flagStake } from "@datadeal/database";
import {
  evaluate,
  evaluateHeadline,
  verifiedAcceptAllRating,
  verifiedRejectRating,
} from "@datadeal/scoring";
import { changedScoreDrivers, documentChanges } from "../../../lib/history";
import { proFeatures } from "../../../lib/pro-features";
import { compareVisitDestinations } from "../../../lib/visit-history";
import { comparePolicyDisclosures } from "../../../lib/policy-history";
import { practiceTakeaways } from "../../../lib/practice-takeaways";
import { reportBenchmark, siteBenchmark } from "../../../lib/site-benchmark";
import {
  acceptAllHomepage,
  visitorSummary,
} from "../../../lib/visitor-summary";
import { publicPolicyHighlights } from "../../../lib/policy-highlights";
import {
  adsenseOnReports,
  adsenseSlots,
  sampleDisplayUnit,
  sampleRewardedUnit,
} from "../../../lib/ads/adsense";
import { acceptedExposureSummary } from "../../../lib/accepted-exposure";
import {
  publicReportEvidence,
  withPracticeEvidenceExcerpts,
} from "../../../lib/public-report-evidence";
import {
  compareConsentDestinations,
  consentChoiceTakeaway,
} from "../../../lib/consent-comparison";
import { isPublicWarning } from "../../../lib/public-warnings";
import { publicContentPageDifference } from "../../../lib/content-page-difference";
import { publicContentPageSample } from "../../../lib/content-pages";
import { textLink } from "../../../lib/link-style";
import { reportMetadata } from "../../../lib/page-metadata";
import {
  defaultVisitEvidence,
  hasAdvancedSnapshotDetails,
} from "../../../lib/browser-summary";
import {
  hasLocalReward,
  guestReportHolders,
  rewardCookie,
  liveRewardsConfigured,
  localRewardEnabled,
  adRewardsReadable,
  rewardedAdUnit,
  rewardHolder,
  pointsEnabled,
} from "../../../lib/local-reward";
import { guestBrowserHash } from "../../../lib/point-offer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const parsed = siteDomain.safeParse(
    decodeURIComponent((await params).domain).toLowerCase(),
  );
  if (!parsed.success) return {};
  const [latest] = (await database?.publishedReportDomains(parsed.data)) ?? [];
  return reportMetadata(parsed.data, latest);
}

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ domain: string }>;
  searchParams: Promise<{
    scan?: string | string[];
    "ad-preview"?: string;
    "ad-test"?: string;
  }>;
}) {
  const requested = decodeURIComponent((await params).domain).toLowerCase();
  const parsed = siteDomain.safeParse(requested);
  if (!parsed.success) notFound();
  // www.example.com is example.com: one report per site.
  if (parsed.data !== requested) {
    const query = new URLSearchParams(
      Object.entries(await searchParams).flatMap(([key, value]) =>
        typeof value === "string" ? [[key, value]] : [],
      ),
    ).toString();
    permanentRedirect("/report/" + parsed.data + (query ? "?" + query : ""));
  }
  const {
    host,
    report: latest,
    score: latestScore,
    history,
  } = await lookup(parsed.data);
  const query = await searchParams;
  const scan = query.scan;
  const published = history.flatMap((row) =>
    (row.state === "completed" || row.state === "partially_completed") &&
    row.report &&
    (demoMode || !row.report.demo)
      ? [scanReport.parse(row.report)]
      : [],
  );
  if (
    scan !== undefined &&
    (typeof scan !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(scan))
  )
    notFound();
  const archivedReports =
    scan && database
      ? await database.archivedReports(host, scan, demoMode)
      : [];
  const report =
    scan === undefined
      ? latest
      : archivedReports[0]
        ? scanReport.parse(archivedReports[0].report)
        : undefined;
  if (scan !== undefined && !report) notFound();
  const headline = report ? evaluateHeadline(report) : undefined;
  const score = headline?.rating ?? latestScore;
  const accepted = report && verifiedAcceptAllRating(report);
  const rejected = report && verifiedRejectRating(report);
  const defaultScore = report && evaluate(report);
  const position = published.findIndex((item) => item.id === report?.id);
  const session = await auth?.api.getSession({ headers: await headers() });
  const pro =
    session && database ? await database.hasPro(session.user.id) : false;
  // Enough points open the report without an ad.
  const points = pointsEnabled();
  const pointBalance =
    session && database && points
      ? (await database.reportPointWallet(session.user.id)).balance
      : 0;
  const rewardCookies = report && adRewardsReadable() ? await cookies() : null;
  const localRewardValue = report
    ? rewardCookies?.get(rewardCookie(report.id))?.value
    : undefined;
  const guestHolder = report && rewardHolder(report.id, localRewardValue);
  const localReward = Boolean(
    report &&
    ((guestHolder && (await database?.hasScanReward(report.id, guestHolder))) ||
      hasLocalReward(report.id, localRewardValue)),
  );
  const accountReward =
    !pro && session && database && report && !report.demo
      ? await database.hasScanReward(report.id, {
          kind: "user",
          userId: session.user.id,
        })
      : false;
  const previousGuests =
    !pro &&
    !localReward &&
    !accountReward &&
    report &&
    !report.demo &&
    report.id === latest?.id &&
    rewardCookies
      ? guestReportHolders(rewardCookies.getAll()).filter(
          (entry) => entry.scanId !== report.id,
        )
      : [];
  // A points watch opens the scans completed since the watch started, not
  // the ones before it.
  const monitoring =
    session && database && points
      ? await database.monitorFor(session.user.id, host)
      : null;
  const watchedScan = Boolean(
    monitoring &&
    report &&
    !report.demo &&
    new Date(report.completedAt).getTime() >= monitoring.since.getTime(),
  );
  const scanReward = localReward || accountReward || watchedScan;
  const saved =
    session && database
      ? await database.isSaved(session.user.id, host)
      : undefined;
  const proWatches =
    pro && session && database
      ? await database.watchingCount(session.user.id)
      : 0;
  const proBoostsLeft =
    pro && session && database
      ? await database.proBoostsLeft(session.user.id)
      : 0;
  // Pro watches are saved sites with alerts on.
  const proWatching =
    pro && session && database && saved
      ? (await database.listWatchlist(session.user.id)).some(
          (item) => item.domain === host && item.document_alerts,
        )
      : false;
  const advanced =
    pro ||
    scanReward ||
    (process.env.DATADEAL_BROWSER_TEST === "true" && report?.demo === true);
  // What changed between scans stays a Pro feature; the list of scans and
  // their scores is part of every advanced report.
  const showHistory = advanced && (!scanReward || pro);
  const unlockedScans =
    advanced && !pro && database
      ? await database.unlockedScans(
          history.map((row) => row.id),
          session?.user.id ?? null,
          rewardCookies ? guestReportHolders(rewardCookies.getAll()) : [],
        )
      : new Set<string>();
  const unlockedScan = (row: { id: string; requestedAt: Date }) =>
    pro ||
    !scanReward ||
    unlockedScans.has(row.id) ||
    row.id === report?.id ||
    hasLocalReward(row.id, rewardCookies?.get(rewardCookie(row.id))?.value) ||
    Boolean(
      monitoring && row.requestedAt.getTime() >= monitoring.since.getTime(),
    );
  let previous =
    scan !== undefined
      ? archivedReports[1] && scanReport.parse(archivedReports[1].report)
      : position >= 0
        ? published[position + 1]
        : undefined;
  if (
    showHistory &&
    report &&
    !previous &&
    database &&
    scan === undefined &&
    history.length === 20
  ) {
    const [, older] = await database.archivedReports(host, report.id, demoMode);
    if (older) previous = scanReport.parse(older.report);
  }
  const comparison =
    showHistory && report && previous
      ? {
          score: changedScoreDrivers(previous, report),
          destinations: compareVisitDestinations(previous, report),
          policy: comparePolicyDisclosures(previous, report),
        }
      : undefined;
  const previousRewardedScan =
    !advanced &&
    scan === undefined &&
    report &&
    !report.demo &&
    (session || previousGuests.length)
      ? await database?.previousRewardedScan(
          host,
          report.id,
          session?.user.id ?? null,
          previousGuests,
        )
      : undefined;
  function visibleRating(rating: typeof score) {
    if (advanced || !rating) return rating;
    return {
      ...rating,
      practiceAssessment: rating.practiceAssessment && {
        coverage: rating.practiceAssessment.coverage,
        ratings: [...rating.practiceAssessment.ratings]
          .sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
          .filter(
            (row, index) => index < 3 || (row.score != null && row.score < 60),
          ),
      },
      // Free readers see the five largest costs; the rest is advanced detail.
      inventoryAssessment: rating.inventoryAssessment && {
        ...rating.inventoryAssessment,
        costs: rating.inventoryAssessment.costs.slice(0, 5),
      },
      adjustments: rating.adjustments.filter(
        (item, index) =>
          index < 5 || item.adjustment !== 0 || isPublicWarning(item),
      ),
    };
  }
  const publicScore = visibleRating(score);
  const summary = visitorSummary(report);
  const acceptedHomepage = acceptAllHomepage(report);
  const practices = practiceTakeaways(
    report,
    headline?.scenario ?? "default",
    { default: defaultScore, accepted, rejected },
    Boolean(advanced),
  );
  const otherWarnings = Object.entries({
    default: defaultScore,
    accepted,
    rejected,
  }).flatMap(([scenario, rating]) =>
    scenario === headline?.scenario
      ? []
      : (rating?.adjustments.filter(isPublicWarning) ?? []),
  );
  const consentDifference = compareConsentDestinations(report);
  const consentTakeaway =
    acceptedExposureSummary(
      defaultScore ?? null,
      accepted,
      new Map(report?.evidence.map((source) => [source.id, source])),
      report?.id,
    ) ?? consentChoiceTakeaway(report, consentDifference);
  const policyHighlights = report ? publicPolicyHighlights(report) : [];

  const defaultVisit = defaultVisitEvidence(report);
  const sampledPages = publicContentPageSample(report);
  const pageDifference = publicContentPageDifference(
    sampledPages,
    defaultVisit?.observation?.type === "browser_consent_counts"
      ? {
          id: defaultVisit.id,
          outside: defaultVisit.observation.externalDomains.length,
          capped: outsideDomainsCapped(defaultVisit.observation),
        }
      : undefined,
  );
  const publicReport =
    !advanced && report
      ? {
          ...report,
          dataPractices: undefined,
          rejectedScoring: undefined,
          pageSample: undefined,
          scoring: undefined,
          scoringCorrection: undefined,
          acceptAllScoring: undefined,
          policyClaims: undefined,
          // Part of the advanced report.
          consentBanner: undefined,
          findings: [],
          evidence: publicReportEvidence(
            report,
            [
              ...summary.claims.flatMap((c) => c.sources.map((s) => s.source)),
              ...(acceptedHomepage ? [acceptedHomepage.source.id] : []),
              ...(pageDifference ? [pageDifference.evidenceId] : []),
              ...policyHighlights.map(({ source }) => source),
              ...practices.flatMap((practice) =>
                practice.citations.map((citation) => citation.id),
              ),
              ...(publicScore?.practiceAssessment?.ratings.flatMap(
                (row) => row.evidenceIds,
              ) ?? []),
              ...(consentTakeaway ? [consentTakeaway.evidenceId] : []),
              ...(consentTakeaway?.beforeChoiceEvidenceId
                ? [consentTakeaway.beforeChoiceEvidenceId]
                : []),
              ...otherWarnings.flatMap((item) => item.evidenceIds),
              ...(publicScore?.adjustments.flatMap(
                (item) => item.evidenceIds,
              ) ?? []),
            ],
            [
              ...practices.map((row) => row.factId),
              ...(publicScore?.practiceAssessment?.ratings.map(
                (row) => row.factId,
              ) ?? []),
              ...(summary.factId ? [summary.factId] : []),
            ],
          ),
        }
      : report && {
          ...withPracticeEvidenceExcerpts(report, [
            ...practices.map((row) => row.factId),
            ...[defaultScore, accepted, rejected].flatMap(
              (rating) =>
                rating?.practiceAssessment?.ratings.map((row) => row.factId) ??
                [],
            ),
            ...(summary.factId ? [summary.factId] : []),
          ]),
          acceptAllScoring: accepted,
          rejectedScoring: rejected,
        };
  const minimizeData = Boolean(
    pro &&
    session &&
    database &&
    (await database.privacyProfile(session.user.id)) === "data_minimization",
  );
  const testAd = Boolean(
    report &&
    !report.demo &&
    !pro &&
    process.env.NODE_ENV === "development" &&
    (query["ad-test"] === "1" || siteConfig().points.localSampleAds),
  );
  const unlockAdUnit =
    testAd && localRewardEnabled() ? sampleRewardedUnit : rewardedAdUnit();
  const guestScanAdUnit = rewardedAdUnit();
  const guestBrowser =
    points && !session && database ? await guestBrowserHash() : null;
  const guestScanEarned = Boolean(
    guestBrowser && (await database?.hasGuestScan(host, guestBrowser)),
  );
  // Google's sample GPT unit in local development; AdSense units otherwise.
  const sampleAdUnit = testAd ? sampleDisplayUnit : undefined;
  const adSlots =
    report && !report.demo && !pro && !sampleAdUnit && adsenseOnReports()
      ? adsenseSlots()
      : undefined;
  const current = history[0]?.state;
  const blockedScan = current === "failed" && history[0]?.failure === "blocked";
  const scanRefund =
    current === "failed" && session && database
      ? await database.scanRefund(session.user.id, history[0].id)
      : 0;
  // No worker can scan right now (no AI key, or the worker is down).
  const scanningPaused = database
    ? !(await database.scanningAvailable().catch(() => true))
    : false;
  const scansPaused =
    (current === "queued" || current === "requested") && scanningPaused;
  const queuePosition =
    !scan && (current === "queued" || current === "requested")
      ? await database?.queuePosition(history[0].id)
      : undefined;
  const activeStages =
    !scan && current === "fetching"
      ? await database?.activeScanStages(history[0].id)
      : undefined;
  const browserVisits = (report?.evidence ?? []).flatMap((source) =>
    source.scanId === report?.id &&
    source.kind === "observed_technical" &&
    source.consentScenario &&
    source.observation?.type === "browser_consent_counts" &&
    source.observation.finalPageKnown !== false &&
    (!report?.consentCoverage ||
      report.consentCoverage[source.consentScenario] === "measured") &&
    source.observation.requests > 0
      ? [
          {
            id: source.id,
            scenario: source.consentScenario,
            url: source.url,
            finalPageKnown: source.observation.finalPageKnown,
            requests: source.observation.requests,
            cookies: source.observation.cookies,
            storage: source.observation.storage,
            requestInspection: source.observation.requestInspection,
            outside: source.observation.externalDomains.length,
          },
        ]
      : [],
  );
  const displayedReport =
    publicReport && (consentTakeaway || (advanced && consentDifference))
      ? {
          ...publicReport,
          evidence: publicReport.evidence.map((row) => {
            const detail =
              advanced &&
              consentDifference?.sources.find((item) => item.id === row.id);
            const excerpt = detail
              ? detail.excerpt
              : consentTakeaway?.evidenceId === row.id
                ? consentTakeaway.text
                : undefined;
            return excerpt
              ? { ...row, excerpt: row.excerpt + " " + excerpt }
              : row;
          }),
        }
      : publicReport;
  const snapshotDetails = hasAdvancedSnapshotDetails(report);
  const historicalScores = new Map(
    published.map((snapshot) => {
      const { grade, score, methodologyVersion, rulesRevision, baseScore } =
        evaluateHeadline(snapshot).rating;
      return [
        snapshot.id,
        { grade, score, methodologyVersion, rulesRevision, baseScore },
      ] as const;
    }),
  );
  // Visitors' browsers that agreed with this report through check runs.
  const communityChecks =
    report && !report.demo && database
      ? await database.communityChecks(report.id)
      : 0;
  const benchmark =
    report && !report.demo && database
      ? reportBenchmark(
          await siteBenchmark(database).catch(() => undefined),
          report,
          score?.score,
        )
      : undefined;
  return (
    <article className="privacy-report mx-auto w-full max-w-[50rem] py-6 sm:py-9">
      <StructuredData
        data={breadcrumbs(
          ["All reports", "/reports"],
          [host, `/report/${encodeURIComponent(host)}`],
        )}
      />
      {(rewardedAdUnit() || liveRewardsConfigured()) && (
        <Suspense fallback={null}>
          <RewardFromQuery signedIn={Boolean(session)} />
        </Suspense>
      )}
      <ReportContent
        proFeatures={
          advanced
            ? []
            : proFeatures(
                report,
                score,
                sampledPages?.pages.length ?? 0,
                history.length,
              )
        }
        host={host}
        report={displayedReport}
        consentDifference={advanced ? consentDifference : undefined}
        benchmark={benchmark}
        practices={practices}
        summaryClaims={summary.claims}
        acceptAllVisitId={acceptedHomepage?.source.id}
        otherWarnings={otherWarnings}
        policyHighlights={policyHighlights}
        score={publicScore}
        defaultScore={advanced ? defaultScore : undefined}
        headlineScenario={headline?.scenario}
        advanced={Boolean(advanced)}
        browserVisits={
          advanced
            ? browserVisits
            : browserVisits.filter(
                (visit) =>
                  visit.scenario === "default" ||
                  visit.id === acceptedHomepage?.source.id,
              )
        }
        contentPages={advanced ? sampledPages : undefined}
        pageDifference={pageDifference}
        advancedAvailable={
          snapshotDetails || Boolean(!report?.demo && defaultVisit && previous)
        }
        defaultBrowserObserved={Boolean(defaultVisit)}
        adPreview={
          !sampleAdUnit &&
          !adSlots &&
          !pro &&
          process.env.NODE_ENV === "development" &&
          query["ad-preview"] === "1"
        }
        activeStages={activeStages}
        current={
          scan === undefined || report?.id === latest?.id ? current : undefined
        }
        blocked={blockedScan}
        queuePosition={queuePosition ?? undefined}
        scansPaused={scansPaused}
        scanCost={
          points
            ? {
                signedIn: Boolean(session),
                price: defaultRefreshPointCost,
                balance: pointBalance,
                included: proBoostsLeft,
                refunded: scanRefund,
                adUnit: session ? null : guestScanAdUnit,
                adWatched: guestScanEarned,
                paused: scanningPaused,
              }
            : undefined
        }
        saved={saved}
        keepUpdated={
          !session || !report || report.demo
            ? undefined
            : pro && (proWatching || proWatches < proIncludedWatches || !points)
              ? {
                  mode: "pro",
                  watching: proWatching,
                  balance: 0,
                  included: { used: proWatches, limit: proIncludedWatches },
                }
              : points
                ? {
                    mode: "points",
                    watching: Boolean(monitoring),
                    balance: pointBalance,
                    schedule: monitoring?.schedule,
                  }
                : undefined
        }
        boost={
          session && points && current === "queued"
            ? {
                scanId: history[0].id,
                balance: pointBalance,
                freeLeft: proBoostsLeft,
              }
            : undefined
        }
        browserScan={
          blockedScan
            ? {
                signedIn: Boolean(session),
                pendingUploads:
                  (await database?.browserScanStatus(host))?.pendingUploads ??
                  0,
                extensionUrl: siteConfig().extensionUrl ?? undefined,
              }
            : undefined
        }
        scanAvailable={Boolean(database)}
        previousRewardedScan={previousRewardedScan}
        adSlots={adSlots}
        sampleAdUnit={sampleAdUnit}
        unlockOffer={
          report &&
          !report.demo &&
          !pro &&
          snapshotDetails &&
          scan === undefined &&
          (unlockAdUnit || (points && session))
            ? {
                host,
                scanId: report.id,
                game: points,
                adUnit: unlockAdUnit,
                signedIn: Boolean(session),
                pointBalance,
              }
            : undefined
        }
        minimizeData={minimizeData}
        archived={scan !== undefined && report?.id !== latest?.id}
        comparison={comparison}
        reportProblem={
          report && !report.demo ? (
            <ReportProblem
              key="report-problem"
              scanId={report.id}
              host={host}
              signedIn={Boolean(session)}
              stake={points ? flagStake : 0}
            />
          ) : undefined
        }
        pdfDownload={
          pro && report && !report.demo ? (
            <PdfDownload key="pdf" host={host} scanId={report.id} />
          ) : undefined
        }
        changes={
          showHistory && report && previous
            ? documentChanges(previous, report)
            : null
        }
        scanCount={
          history.filter(
            (row) =>
              row.state === "completed" || row.state === "partially_completed",
          ).length
        }
        history={
          advanced
            ? history.map((row) => ({
                id: row.id,
                date: row.requestedAt.toISOString(),
                state: row.state,
                rating: historicalScores.get(row.id),
                unlocked: unlockedScan(row),
              }))
            : []
        }
        historyUnlock={
          advanced && !pro
            ? {
                signedIn: Boolean(session),
                balance: pointBalance,
                pastCost: pastReportPointCost,
                latestCost: defaultReportPointCost,
              }
            : undefined
        }
      />
      {report && !report.demo && (
        <ReportTrust
          host={host}
          communityChecks={communityChecks}
          visitorOnly={report.collectedBy === "visitor_browser"}
          ownBrowser={report.collectedBy === "datadeal_browser"}
        />
      )}
      {pro && report && !report.demo && (
        <div className="mt-6">
          <a
            className={textLink}
            href={`/api/v1/domains/${host}/export?scan=${report.id}`}
          >
            Download report as JSON
          </a>
        </div>
      )}
    </article>
  );
}
