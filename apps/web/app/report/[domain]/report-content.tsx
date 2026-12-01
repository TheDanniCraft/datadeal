"use client";

import { AdvancedPreview } from "./report-illustrations";
import type { ProFeature } from "../../../lib/pro-features";
import { ReportIcon } from "./report-icon";
import { combineCosts, reportSignals } from "@datadeal/scoring";
import { ReportSignalIcons } from "./report-signals";
import { BrowserScan } from "./browser-scan";
import { ReportOverview } from "./report-overview";
import { TrendChip } from "@heroui-pro/react";
import { PastScanUnlock } from "./past-scan-unlock";
import { proPlansPath } from "../../../lib/checkout-return";
import type { ReportBenchmark } from "../../../lib/site-benchmark";
import { pageName } from "../../../lib/content-pages";
import { ReportCompare } from "./report-compare";
import {
  citationColors,
  documentTitle,
  ReportCitations,
} from "./evidence-dialog";
import { ReportAdvertisement } from "./report-advertisement";
import type { AdSenseSlots } from "../../../lib/ads/adsense";
import { RequestScan } from "./request-scan";
import { EvidenceSection } from "./evidence-section";
import { PolicyTopics } from "./policy-topics";
import { ScanProgress } from "./scan-progress";
import { ProviderDisclosure } from "../../data-flow/provider-lookup";
import { RewardedAdTest } from "./rewarded-ad-test";
import { BoostScan } from "./boost-scan";
import { WatchButton } from "./keep-updated";
import type { WatchSchedule } from "@datadeal/contracts/watch-schedule";
import { SaveSite } from "../../account/library/library-controls";
import { LocalDate, useTimeZone } from "../../../lib/local-date";
import { useClientReady } from "../../use-client-ready";
import type { publicPolicyHighlights } from "../../../lib/policy-highlights";
import { publicReportEvidence } from "../../../lib/public-report-evidence";
import { isPublicWarning as critical } from "../../../lib/public-warnings";
import {
  type PublicContentPageSample,
  contentPageEvidenceTitle,
} from "../../../lib/content-pages";
import { isPolicyDocument } from "../../../lib/report-documents";
import { ContextFindings } from "./context-findings";
import { CompanyFindings } from "./company-findings";
import { FingerprintingFindings } from "./fingerprinting-findings";
import { CookieBanner } from "./cookie-banner";
import {
  companyFindings,
  recipientServices,
  type RecipientService,
} from "../../../lib/company-findings";
import { HistoryComparison, type ScanComparison } from "./history-comparison";
import type { PracticeTakeaway } from "../../../lib/practice-takeaways";
import { ReportContentPages } from "./report-content-pages";
import type { compareConsentDestinations } from "../../../lib/consent-comparison";
import { summarizeDefaultVisit } from "../../../lib/browser-summary";
import {
  publicProviderDisclosures,
  publicRequestFindings,
  selfHostedAnalyticsDisclosure,
} from "../../../lib/request-findings";
import { bundledSiteFavicon } from "../../../lib/site-favicon";
import { ratingGuidance } from "../../../lib/rating-guidance";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Accordion,
  Alert,
  Avatar,
  Button,
  Card,
  Chip,
  Meter,
  Separator,
  Spinner,
  Table,
  Tabs,
  buttonVariants,
} from "@heroui/react";
import { Timeline } from "@heroui-pro/react/timeline";
import { HoverCard } from "@heroui-pro/react/hover-card";
import { LineChart } from "@heroui-pro/react/line-chart";
import { EmptyState } from "@heroui-pro/react/empty-state";
import {
  isActiveScan,
  states,
  type ConsentOutcome,
  scenarioLabel as ratingLabels,
  noChoiceVisitLabel,
  type DataPractice,
  type PolicyTopic,
  type ScanReport,
  type ScanStage,
  registrableDomain,
  siteCategories,
  siteConnections,
} from "@datadeal/contracts";
import Link from "next/link";
import { insightsHref } from "../../../lib/insight-tags";
import type { evaluate } from "@datadeal/scoring";
import { selfHostedPlausible } from "@datadeal/contracts/hosting-disclosure";
import { measuredContentVisits } from "@datadeal/contracts/content-page";
import { linkVariants } from "@heroui/styles";

type Score = ReturnType<typeof evaluate>;
type ScoringRules = Pick<
  Score,
  "methodologyVersion" | "rulesRevision" | "baseScore"
>;

function sameScoringRules(left: ScoringRules, right: ScoringRules) {
  return (
    !!left.rulesRevision &&
    left.baseScore === right.baseScore &&
    left.methodologyVersion === right.methodologyVersion &&
    left.rulesRevision === right.rulesRevision
  );
}
type Adjustment = Score["adjustments"][number];
type ReportEvidence = ScanReport["evidence"][number];

type ObservationRow = {
  source: ReportEvidence;
  title: string;
  kind: "Observed" | "Policy" | "Provider policy";
  evidenceLabel: string;
  detail?: string;
  icon?: "contact" | "calendar" | "chart";
  provider?: string;
  quote?: string;
  referringEvidenceId?: string;
};

type SummarySource = { source: string; label: string; quote?: string };
type SummaryClaim = { text: ReactNode; sources?: SummarySource[] };

function SummaryText({ claims }: { claims: SummaryClaim[] }) {
  return (
    <p>
      {claims.map(({ text, sources }, index) => {
        const first = sources?.[0];
        const tone = index % citationColors.length;
        return (
          <span key={index}>
            {index > 0 && " "}
            {first ? (
              <a
                href={"#evidence-" + first.source}
                aria-haspopup="dialog"
                data-citation-tone={tone}
                data-citation-quote={first.quote}
                data-citation-group={
                  sources && sources.length > 1
                    ? JSON.stringify(sources)
                    : undefined
                }
                className={`summary-citation group rounded-sm text-foreground hover:bg-(--cite)/8 focus-visible:bg-(--cite)/8 ${citationColors[tone]}`}
              >
                <span className="underline decoration-(--cite) decoration-1 underline-offset-[0.19em] group-hover:decoration-2 group-focus-visible:decoration-2">
                  {text}
                </span>
                {"\u00a0"}
                <sup
                  aria-hidden="true"
                  className="whitespace-nowrap text-[.69em] font-semibold text-(--cite) [&_svg]:inline-block [&_svg]:size-[1em] [&_svg]:align-[-.08em]"
                >
                  <ReportIcon name="policy" /> {index + 1}
                </sup>
                <span className="sr-only">
                  {" "}
                  {first.label}
                  {sources && sources.length > 1
                    ? `, ${sources.length} supporting sources`
                    : ""}
                </span>
              </a>
            ) : (
              text
            )}
          </span>
        );
      })}
    </p>
  );
}

function ProviderPolicyLink({
  host,
  rows,
}: {
  host: string;
  rows: ObservationRow[];
}) {
  const references: SummarySource[] = rows.map(
    ({ source, evidenceLabel, quote }) => ({
      source: source.id,
      label: evidenceLabel,
      quote,
    }),
  );
  for (const id of new Set(rows.map((row) => row.referringEvidenceId))) {
    if (id) references.push({ source: id, label: "Referring site policy" });
  }
  return (
    <a
      href={"#evidence-" + rows[0]!.source.id}
      data-citation-group={JSON.stringify(references)}
      data-citation-quote={rows[0]!.quote}
      aria-haspopup="dialog"
      aria-label={"Read the provider policy for " + host}
      className={linkVariants().base({
        className:
          "inline-flex min-h-11 w-fit items-center gap-1.5 wrap-anywhere rounded-md text-sm focus-visible:outline-2 focus-visible:outline-accent",
      })}
    >
      {host} provider policy <ReportIcon name="forward" />
    </a>
  );
}

function ReportObservations({ rows }: { rows: ObservationRow[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return null;
  const providers = new Map<string, ObservationRow[]>();
  const findings = rows.filter((row) => !row.provider);
  for (const row of rows) {
    if (row.provider) {
      const entries = providers.get(row.provider) ?? [];
      entries.push(row);
      providers.set(row.provider, entries);
    }
  }
  const providerLinks = Array.from(providers, ([host, entries]) => ({
    host,
    entries,
    // Only place a provider next to a use case if the scan links the sources.
    related: findings.find((finding) =>
      entries.some((entry) => entry.referringEvidenceId === finding.source.id),
    ),
  }));
  return (
    <section className="mt-9" aria-labelledby="report-observations-title">
      <h2 className="mb-4 text-xl font-semibold" id="report-observations-title">
        When you use this site
      </h2>
      <Card
        id="report-visitor-findings"
        className="block divide-y divide-separator overflow-hidden p-0"
      >
        {(expanded ? findings : findings.slice(0, 4)).map((finding) => {
          const { source, title, kind, detail, evidenceLabel, quote, icon } =
            finding;
          return (
            <div key={source.id + title} className="min-w-0">
              <a
                href={"#evidence-" + source.id}
                data-citation-quote={quote}
                aria-haspopup="dialog"
                aria-label={title + " — " + evidenceLabel}
                className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 p-4 text-foreground no-underline transition-colors hover:bg-default/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5"
              >
                <Avatar aria-hidden="true" className="mt-0.5">
                  <Avatar.Fallback className="text-muted">
                    <ReportIcon
                      name={icon ?? (kind === "Observed" ? "glance" : "policy")}
                    />
                  </Avatar.Fallback>
                </Avatar>
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-xs text-muted">
                    {kind === "Observed" ? "Browser visit" : "Site policy"}
                  </span>
                  <strong className="text-[.95rem] leading-snug font-semibold group-hover:underline">
                    {title}
                  </strong>
                  {detail && (
                    <span className="text-sm leading-relaxed text-muted">
                      {detail}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden="true"
                  className="mt-2 text-muted group-hover:text-accent"
                >
                  ›
                </span>
              </a>
              {providerLinks
                .filter(({ related }) => related === finding)
                .map(({ host, entries }) => (
                  <div key={host} className="-mt-2 ps-17 pe-4 pb-3 sm:pe-5">
                    <ProviderPolicyLink host={host} rows={entries} />
                  </div>
                ))}
            </div>
          );
        })}
      </Card>
      {findings.length > 4 && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          aria-controls="report-visitor-findings"
          aria-expanded={expanded}
          onPress={() => setExpanded(!expanded)}
        >
          {expanded
            ? "Show fewer findings"
            : findings.length === 5
              ? "Show 1 more finding"
              : `Show ${findings.length - 4} more findings`}
        </Button>
      )}
      {providerLinks
        .filter(({ related }) => !related)
        .map(({ host, entries }) => (
          <div key={host}>
            <ProviderPolicyLink host={host} rows={entries} />
          </div>
        ))}
    </section>
  );
}

function PublicSources({
  evidence,
  privacyDocumentIds,
  title = "Sources",
}: {
  evidence: ReportEvidence[];
  privacyDocumentIds: string[];
  title?: string;
}) {
  const groups = new Map<string, ReportEvidence[]>();
  const other = [];
  for (const source of evidence) {
    if (!isPolicyDocument(source) || !source.url) {
      other.push(source);
      continue;
    }
    const group = groups.get(source.url) ?? [];
    group.push(source);
    groups.set(source.url, group);
  }
  return (
    <>
      {groups.size > 0 && (
        <Section title={title}>
          {[...groups.values()].map((sources) => {
            const first = sources[0];
            const name = documentTitle(
              sources,
              sources.some(({ id }) => privacyDocumentIds.includes(id)),
            );
            return (
              <div key={first.id}>
                <a
                  href={"#evidence-" + first.id}
                  data-document-reader=""
                  aria-haspopup="dialog"
                  className="group grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2.5 text-foreground hover:bg-default/60 focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <Avatar aria-hidden="true">
                    <Avatar.Fallback className="text-muted">
                      <ReportIcon name="policy" />
                    </Avatar.Fallback>
                  </Avatar>
                  <span className="grid min-w-0 gap-0.5">
                    <strong className="font-medium group-hover:underline">
                      {name}
                    </strong>
                    <span className="truncate text-xs text-muted">
                      {first.url
                        ? new URL(first.url).hostname +
                          new URL(first.url).pathname
                        : "Saved document"}
                    </span>
                  </span>
                  <ReportIcon name="forward" />
                </a>
                {sources.map((source) => (
                  <div
                    key={source.id}
                    id={"evidence-" + source.id}
                    className="hidden space-y-2 rounded-lg bg-default p-4 target:block"
                  >
                    <p
                      lang={source.language}
                      className="text-sm leading-relaxed wrap-anywhere"
                    >
                      {source.excerpt}
                    </p>
                    {source.url && (
                      <a
                        className={linkVariants().base({
                          className: "text-sm",
                        })}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open original document
                      </a>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </Section>
      )}
      {other.map((source) => (
        <section
          key={source.id}
          id={"evidence-" + source.id}
          className="hidden rounded-lg bg-surface p-4 target:block"
        >
          <h3 className="text-base font-medium">
            {contentPageEvidenceTitle(source) ??
              (source.consentScenario
                ? ratingLabels[source.consentScenario] + " · Browser evidence"
                : "Source excerpt")}
          </h3>
          <p className="text-sm leading-relaxed wrap-anywhere">
            {source.excerpt}
          </p>
          {source.url && (
            <a
              className={linkVariants().base({ className: "text-sm" })}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              Open source
            </a>
          )}
        </section>
      ))}
    </>
  );
}

/** The policy tile each AI statement belongs to. */
const claimTopic = {
  data_category: "collection",
  purpose: "purpose",
  recipient: "sharing",
  retention: "retention",
} as const satisfies Record<string, PolicyTopic>;

const policyTopicLabels: Record<PolicyTopic, string> = {
  collection: "Data collection",
  purpose: "How data is used",
  sharing: "Data sharing",
  retention: "Retention",
  legal_basis: "Legal basis",
  transfers: "International transfers",
  rights: "User rights",
  contact: "Contact and data protection officer",
};

const consentChoices = [
  ["default", "Default visit"],
  ["rejected", "Optional consent rejected"],
  ["accepted", "Optional consent accepted"],
] as const;

function consentGap(outcome?: ConsentOutcome) {
  switch (outcome) {
    case "control_unavailable":
      return "The scanner did not find a visible control for this choice.";
    case "subscription_required":
      return "There is no free way to refuse. The banner offers a paid subscription instead (“pay or accept”).";
    case "inconclusive":
      return "The scanner tried this scenario but could not confirm its result.";
    case "untested":
      return "This scenario was not tested.";
    default:
      return "This scan has no confirmed result for this scenario.";
  }
}

/** A past score as a number in its rating colour. */
function HistoryScore({
  score,
  grade,
}: {
  score: number | null;
  grade: string;
}) {
  return (
    <span
      data-rating={grade.toLowerCase()}
      className="font-semibold whitespace-nowrap text-[var(--rating,var(--muted))] tabular-nums"
    >
      {score ?? grade}
      {score !== null && (
        <span className="text-xs font-normal text-muted">/100</span>
      )}
      <span className="sr-only"> · {grade}</span>
    </span>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="report-drill mt-8 grid min-w-0 gap-3">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Divides the report into its parts: overview, advanced report, evidence. */
function ChapterHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mt-16 mb-8 grid gap-1 border-t border-separator pt-6">
      <p className="text-xs font-semibold tracking-wider text-accent uppercase">
        {title}
      </p>
      <p className="text-sm text-muted">{description}</p>
    </div>
  );
}

type InventoryAssessment = NonNullable<Score["inventoryAssessment"]>;

function InventoryBreakdown({
  score,
  assessment,
  evidenceById,
  headline,
}: {
  score: Score;
  assessment: InventoryAssessment;
  evidenceById: ReadonlyMap<string, ReportEvidence>;
  headline: boolean;
}) {
  const costs = assessment.costs;
  const exact = assessment.breakdown;
  const combined = combineCosts(costs.map(({ cost }) => cost));
  const worst = Math.round(exact?.worst ?? costs[0]?.cost ?? 0);
  const raw = Math.round(exact?.raw ?? Math.max(0, 100 - combined));
  // Rounded parts that add up to the rounded raw score.
  const rest = Math.max(0, 100 - worst - raw);
  const otherItems = exact?.otherItems ?? Math.max(0, costs.length - 1);
  const banner = exact?.banner ?? 0;
  const pull = (score.score ?? raw) - raw - banner;
  // One line per company: its largest item.
  const companies = new Map<string, (typeof costs)[number]>();
  for (const item of costs) {
    const key = item.vendor ?? item.label;
    if (!companies.has(key)) companies.set(key, item);
  }
  const top = [...companies.entries()].slice(0, 5);
  const steps: [string, string, string?][] = [
    ["Start", "100"],
    [
      costs[0]
        ? "Largest cost · " + (costs[0].vendor ?? costs[0].label)
        : "Largest cost",
      worst ? "−" + worst : "0",
    ],
    [
      `Everything else · ${otherItems} ${otherItems === 1 ? "item" : "items"}`,
      rest ? "−" + rest : "0",
      "Grows slowly with the number of items, at most 30 points.",
    ],
  ];
  if (pull)
    steps.push([
      "Parts we couldn't test",
      (pull > 0 ? "+" : "−") + Math.abs(pull),
      "When part of a site couldn't be tested, the score moves toward 50.",
    ]);
  if (banner)
    steps.push([
      "Cookie banner",
      (banner > 0 ? "+" : "−") + Math.abs(banner),
      "How fair the cookie banner is, checked against EU guidance.",
    ]);
  return (
    <div className="grid gap-4">
      <p className="text-sm leading-relaxed">{score.verdict}</p>
      <Card className="block overflow-hidden p-0">
        <dl className="grid text-sm">
          {steps.map(([label, value, hint]) => (
            <div
              key={label}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-separator px-4 py-2.5"
            >
              <dt className="min-w-0">
                {label}
                {hint && (
                  <span className="block text-xs text-muted">{hint}</span>
                )}
              </dt>
              <dd className="self-center font-medium tabular-nums">{value}</dd>
            </div>
          ))}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 bg-default/50 px-4 py-2.5 font-semibold">
            <dt>Score</dt>
            <dd className="tabular-nums">{score.score ?? "Unrated"}</dd>
          </div>
        </dl>
      </Card>
      {top.length > 0 && (
        <div className="grid gap-1">
          <h3 className="text-sm font-semibold">Biggest costs</h3>
          <p className="text-xs leading-relaxed text-muted">
            Each cost as if it were the only one. The largest counts in full;
            all others together count less, at most 30 points, so these
            don&apos;t add up to the score.
          </p>
          <ul className="list-none divide-y divide-separator p-0">
            {top.map(([name, item]) => {
              const evidence = item.evidenceIds.find((id) =>
                evidenceById.has(id),
              );
              return (
                <li
                  key={name}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-2 text-sm"
                >
                  <span className="min-w-0">
                    {evidence ? (
                      <a
                        className={linkVariants().base()}
                        href={"#evidence-" + evidence}
                        aria-haspopup="dialog"
                      >
                        {name}
                      </a>
                    ) : (
                      name
                    )}
                    {item.consentPenalty && (
                      <span className="text-muted"> · before you choose</span>
                    )}
                    {item.outsideEu && (
                      <span className="text-muted"> · outside the EU</span>
                    )}
                  </span>
                  <span className="font-medium tabular-nums">
                    −{Math.round(item.cost)}
                  </span>
                </li>
              );
            })}
          </ul>
          {headline && (
            <a
              className={linkVariants().base({ className: "text-sm" })}
              href="#companies-title"
            >
              See every company
            </a>
          )}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted">
        {assessment.coverage} {score.confidence} confidence.{" "}
        <a className={linkVariants().base()} href="/methodology">
          How scoring works
        </a>
      </p>
    </div>
  );
}

function RatingCalculation({
  score,
  scenarioLabel,
  headline,
  evidenceById,
  practices,
  correctedRating,
  untested,
  bare = false,
}: {
  bare?: boolean;
  /** Shown as a second item under the calculation. */
  untested?: ReactNode;
  score: Score;
  scenarioLabel: string;
  headline: boolean;
  evidenceById: ReadonlyMap<string, ReportEvidence>;
  practices: PracticeTakeaway[];
  correctedRating?: { previous: number | null; date: string; reason: string };
}) {
  const practiceById = new Map(practices.map((row) => [row.factId, row]));
  const findings = score.adjustments;
  const netAdjustment = findings.reduce(
    (sum, finding) => sum + finding.adjustment,
    0,
  );
  const [verdict, advice] = ratingGuidance[score.grade];
  const body = (
    <>
      {correctedRating && (
        <p>
          Rating corrected on{" "}
          <LocalDate
            value={correctedRating.date}
            options={{ dateStyle: "medium" }}
          />
          . Previously {correctedRating.previous ?? "unrated"}.{" "}
          {correctedRating.reason}
        </p>
      )}
      {!score.inventoryAssessment && (
        <>
          <p>
            <strong>
              {scenarioLabel} ·{" "}
              {score.practiceAssessment ? score.verdict : verdict}
            </strong>
          </p>
          {!score.practiceAssessment && <p>{advice}</p>}
          <p className="text-sm text-muted">{score.confidence} confidence</p>
        </>
      )}
      {score.inventoryAssessment ? (
        <InventoryBreakdown
          score={score}
          assessment={score.inventoryAssessment}
          evidenceById={evidenceById}
          headline={headline}
        />
      ) : score.practiceAssessment ? (
        <>
          {score.score !== null && (
            <p>
              The lowest supported practice rating determines the score for this
              visit. Repeated observations of the same practice count once.
            </p>
          )}
          <ul className="list-none divide-y divide-separator p-0">
            {[...score.practiceAssessment.ratings]
              .sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
              .map((factor) => (
                <li
                  key={factor.factId}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-2"
                >
                  <div>
                    {practiceById.get(factor.factId) && (
                      <p>{practiceById.get(factor.factId)?.summary}</p>
                    )}
                    <span className="text-sm text-muted">{factor.reason}</span>
                  </div>
                  <strong className="whitespace-nowrap tabular-nums">
                    {factor.score == null ? "Unrated" : factor.score + "/100"}
                  </strong>
                  <div className="flex flex-wrap gap-x-3 text-xs">
                    {factor.evidenceIds
                      .filter((id) => evidenceById.has(id))
                      .map((id, index) => {
                        const citation = practiceById
                          .get(factor.factId)
                          ?.citations.find((row) => row.id === id);
                        return (
                          <a
                            className={linkVariants().base()}
                            key={id}
                            href={"#evidence-" + id}
                            data-citation-quote={citation?.quote}
                          >
                            {citation?.label ?? "Evidence " + (index + 1)}
                          </a>
                        );
                      })}
                  </div>
                </li>
              ))}
          </ul>
        </>
      ) : findings.length > 0 ? (
        <dl className="review-factors my-3 divide-y divide-separator [&>div]:grid [&>div]:grid-cols-[1fr_auto] [&>div]:items-baseline [&>div]:gap-3 [&>div]:py-2 [&_dd]:tabular-nums [&_[data-impact=positive]_dd]:text-success [&_[data-impact=negative]_dd]:text-warning">
          {score.score !== null && (
            <div>
              <dt>
                {headline ? "Starting score" : "Starting score for this visit"}
              </dt>
              <dd>{score.baseScore}</dd>
            </div>
          )}
          {[...findings]
            .sort(
              (a, b) =>
                Number(a.adjustment === 0) - Number(b.adjustment === 0) ||
                b.adjustment - a.adjustment,
            )
            .map((item, index) => (
              <div
                key={index}
                data-impact={
                  item.adjustment > 0
                    ? "positive"
                    : item.adjustment < 0
                      ? "negative"
                      : "neutral"
                }
              >
                <dt>
                  {item.title}
                  {item.evidenceIds
                    .filter((id) => evidenceById.has(id))
                    .map((id, sourceIndex, ids) => (
                      <a
                        key={id}
                        className={linkVariants().base({
                          className: "score-evidence-link mt-1 block text-sm",
                        })}
                        href={"#evidence-" + id}
                        aria-label={
                          "View evidence for " +
                          item.title +
                          (ids.length > 1 ? " (" + (sourceIndex + 1) + ")" : "")
                        }
                      >
                        {ids.length > 1
                          ? "Source " + (sourceIndex + 1)
                          : "View evidence"}
                      </a>
                    ))}
                </dt>
                <dd>
                  {item.adjustment === 0
                    ? "0"
                    : item.adjustment > 0
                      ? "+" + item.adjustment
                      : "−" + Math.abs(item.adjustment)}
                </dd>
              </div>
            ))}
          <div className="font-semibold">
            <dt>DataDeal Score</dt>
            <dd>{score.score} / 100</dd>
          </div>
        </dl>
      ) : (
        <p>No score adjustments are available for this scan.</p>
      )}
      {!score.practiceAssessment &&
        !score.inventoryAssessment &&
        score.baseScore != null && (
          <p>
            {score.baseScore} {netAdjustment < 0 ? "−" : "+"}{" "}
            {Math.abs(netAdjustment)} = {score.baseScore + netAdjustment}{" "}
            points.
          </p>
        )}
      {!score.inventoryAssessment && (
        <p>
          <a className={linkVariants().base()} href="/methodology">
            See the scoring scale
          </a>
        </p>
      )}
    </>
  );
  // Inside the scenario tabs: open, without its own disclosure.
  if (bare)
    return (
      <div
        id={headline ? "score-breakdown" : undefined}
        className="report-calculation grid gap-3 text-foreground"
      >
        {body}
      </div>
    );
  return (
    <section
      id={headline ? "score-breakdown" : undefined}
      className="report-calculation"
      aria-label="Score calculation"
    >
      <Separator />
      <Accordion>
        <Accordion.Item id="score-factors">
          <Accordion.Heading>
            <Accordion.Trigger>
              How the score was calculated
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="text-foreground">{body}</Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
        {untested && (
          <Accordion.Item id="untested">
            <Accordion.Heading>
              <Accordion.Trigger>
                What wasn&apos;t tested
                <Accordion.Indicator />
              </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
              <Accordion.Body className="grid gap-2 text-foreground">
                {untested}
              </Accordion.Body>
            </Accordion.Panel>
          </Accordion.Item>
        )}
      </Accordion>
    </section>
  );
}

function Severity({ severity }: { severity: Adjustment["severity"] }) {
  const color = {
    positive: "success",
    informational: "default",
    caution: "warning",
    critical: "danger",
  } as const;
  return (
    <Chip
      size="sm"
      variant="soft"
      color={color[severity]}
      className="capitalize"
    >
      <Chip.Label>{severity}</Chip.Label>
    </Chip>
  );
}

const sourceMoments = {
  default: "before you choose",
  rejected: "after rejecting",
  accepted: "after accepting",
} as const;

/** "browser-page-3-rejected" → "Other page, after rejecting". */
function sourceLabel(id: string) {
  const visit = /^browser-(consent|page-\d+)-(default|rejected|accepted)$/.exec(
    id,
  );
  if (visit)
    return (
      (visit[1] === "consent" ? "Homepage" : "Other page") +
      ", " +
      sourceMoments[visit[2] as keyof typeof sourceMoments]
    );
  return "Record";
}

/** Which page a visit record belongs to, for grouping its links. */
function sourcePage(id: string) {
  const visit =
    /^browser-(consent|page-\d+)-(?:default|rejected|accepted)$/.exec(id);
  if (!visit) return undefined;
  return visit[1] === "consent" ? "Homepage" : "Other pages";
}

/**
 * Links to the records behind a finding. Visits are grouped by page
 * ("Homepage · 3 visits") so a provider seen everywhere stays one line.
 */
function SourceLinks({ item }: { item: Pick<Adjustment, "evidenceIds"> }) {
  if (!item.evidenceIds.length) return null;
  const groups = new Map<string, string[]>();
  for (const id of item.evidenceIds) {
    const key = sourcePage(id) ?? id;
    groups.set(key, [...(groups.get(key) ?? []), id]);
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted">Seen in</span>
      {[...groups].map(([key, ids]) => (
        <a
          key={key}
          href={"#evidence-" + ids[0]}
          aria-haspopup="dialog"
          className={buttonVariants({
            variant: "tertiary",
            size: "sm",
            className: "h-7 px-2.5 text-xs",
          })}
        >
          {sourcePage(ids[0])
            ? `${key} · ${ids.length} ${ids.length === 1 ? "visit" : "visits"}`
            : sourceLabel(ids[0])}
        </a>
      ))}
    </div>
  );
}

type DestinationVisit = {
  evidenceId: string;
  label: string;
  scenario?: "default" | "rejected" | "accepted";
  /** Path of a sampled page; absent for the homepage. */
  page?: string;
  afterChoice: boolean;
  responded: boolean;
};

type ProviderReference = {
  domain: string;
  scanId: string;
  evidenceId: string;
  responded?: boolean;
};

type FlowDestination = {
  label: string;
  explanation: string;
  evidenceIds: string[];
  observed?: boolean;
  visits?: DestinationVisit[];
  declared?: boolean;
  relatedSources?: { href: string; label: string }[];
  service?: RecipientService;
};

function flowEvidence(destination: FlowDestination) {
  if (destination.declared && destination.observed) return "both";
  return destination.declared ? "policy" : "observed";
}

const servicePurposeLabels = {
  advertising: "Advertising",
  analytics: "Analytics",
  hosting: "Hosting",
  needed: "Needed for the site",
  unknown: "Unidentified",
} as const;
const servicePurposeTone = {
  advertising: "danger",
  analytics: "warning",
  hosting: "default",
  needed: "success",
  unknown: "default",
} as const;

const flowEvidenceLabels = {
  observed: "Browser observation",
  policy: "Policy disclosure",
  both: "Browser and policy",
};

const providerDescriptions = new Map([
  [
    "gstatic.com",
    {
      name: "Google service infrastructure",
      description:
        "Google lists this domain among the hosts used by its services.",
      source:
        "https://knowledge.workspace.google.com/admin/security/firewall-and-proxy-settings",
      relatedSite: "google.com",
    },
  ],
  [
    "instagram.com",
    {
      name: "Instagram",
      description:
        "Instagram is one of the services Meta documents alongside Facebook.",
      source:
        "https://developers.facebook.com/docs/content-library-and-api/content-library-api/overview",
      relatedSite: "facebook.com",
    },
  ],
  [
    "morgen.so",
    {
      name: "Morgen",
      description:
        "A calendar and scheduling tool that offers appointment booking links.",
      source: "https://www.morgen.so/",
    },
  ],
  [
    "google-analytics.com",
    {
      name: "Google Analytics",
      description:
        "Google documents this domain as an endpoint for sending measurement events.",
      source:
        "https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference#transport",
    },
  ],
  [
    "doubleclick.net",
    {
      name: "Google advertising",
      description:
        "Google documents ad-serving endpoints on this domain for Google Ad Manager.",
      source: "https://support.google.com/admanager/answer/10358597",
    },
  ],
]);

function uniquePageNames(paths: string[]) {
  const seen = new Map<string, number>();
  return new Map(
    paths.map((path) => {
      const name = pageName(path);
      const count = (seen.get(name) ?? 0) + 1;
      seen.set(name, count);
      return [path, count > 1 ? `${name} ${count}` : name];
    }),
  );
}

const visitColumns = [
  ["default", "Before you choose"],
  ["rejected", "After rejecting"],
  ["accepted", "After accepting"],
] as const;

function DestinationVisits({ visits }: { visits: DestinationVisit[] }) {
  const structured = visits.filter((visit) => visit.scenario);
  if (!structured.length)
    return (
      <SourceLinks item={{ evidenceIds: visits.map((v) => v.evidenceId) }} />
    );
  const columns = visitColumns.filter(([scenario]) =>
    structured.some((visit) => visit.scenario === scenario),
  );
  const paths = [
    ...new Set(structured.flatMap(({ page }) => (page ? [page] : []))),
  ];
  const names = uniquePageNames(paths);
  const rows: [string | undefined, string][] = [
    ...(structured.some(({ page }) => !page)
      ? [[undefined, "Homepage"] as [undefined, string]]
      : []),
    ...paths.map((path) => [path, names.get(path)!] as [string, string]),
  ];
  return (
    <Table className="min-w-0">
      <Table.ScrollContainer>
        <Table.Content
          aria-label="Visits where this destination appeared"
          className="w-full text-sm"
        >
          <Table.Header>
            <Table.Column id="page" isRowHeader>
              Page
            </Table.Column>
            {columns.map(([scenario, label]) => (
              <Table.Column
                key={scenario}
                id={scenario}
                className="text-center"
              >
                {label}
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body>
            {rows.map(([path, name]) => (
              <Table.Row key={path ?? "home"} id={path ?? "home"}>
                <Table.Cell className="font-medium">
                  <span title={path}>{name}</span>
                </Table.Cell>
                {columns.map(([scenario]) => {
                  const visit = structured.find(
                    (v) => v.scenario === scenario && v.page === path,
                  );
                  return (
                    <Table.Cell key={scenario} className="text-center">
                      {visit ? (
                        <a
                          href={"#evidence-" + visit.evidenceId}
                          aria-haspopup="dialog"
                          className={buttonVariants({
                            variant: "ghost",
                            size: "sm",
                            className: "text-accent",
                          })}
                          title={
                            visit.responded
                              ? "The browser connected"
                              : "The browser tried to connect"
                          }
                        >
                          {visit.responded ? "Connected" : "Tried"}
                        </a>
                      ) : (
                        <span className="text-muted" aria-label="Not seen">
                          –
                        </span>
                      )}
                    </Table.Cell>
                  );
                })}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}

const scenarioNames = {
  default: "before a choice",
  rejected: "reject all",
  accepted: "accept all",
} as const;

function technicalSourceTitle(source: ReportEvidence) {
  const o = source.observation;
  if (o?.type === "policy_section") return o.heading;
  if (o?.type === "browser_consent_counts")
    return source.consentScenario
      ? `Homepage visit (${scenarioNames[source.consentScenario]})`
      : "Homepage visit";
  if (o?.type === "browser_content_page") return "Page visit";
  if (o?.type === "dns_cname") return "DNS lookup";
  if (o?.type === "html_resource_hosts") return "Homepage HTML";
  if (o?.type === "response_cookie_attributes") return "Cookie headers";
  if (o?.type === "provider_policy") return o.providerHost + " privacy policy";
  return source.url ? new URL(source.url).hostname : "Source";
}

function jobStateLabel(state: string) {
  if (state === "completed") return "Completed";
  if (state === "partially_completed") return "Partial";
  if (state === "failed") return "Failed";
  if (state === "requested" || state === "queued") return "Queued";
  return "In progress";
}

function describeDestination(item: FlowDestination, currentHost: string) {
  const provider = providerDescriptions.get(
    item.label.toLowerCase().replace(/^www\./, ""),
  );
  const title = provider?.name ?? item.service?.vendor ?? item.label;
  const text = [
    provider?.description ??
      item.service?.reason ??
      (!item.explanation ? "We couldn't identify what this service does." : ""),
    provider?.relatedSite === currentHost.toLowerCase().replace(/^www\./, "")
      ? "The site and this service belong to the same company."
      : "",
    // Known services are described above; the visit table has the detail.
    provider || item.service ? "" : item.explanation,
  ]
    .filter(Boolean)
    .join(" ");
  return { provider, title, text };
}

function DestinationCard({
  item,
  currentHost,
}: {
  item: FlowDestination;
  currentHost: string;
}) {
  const { provider, title, text } = describeDestination(item, currentHost);
  const pages = new Set(item.visits?.map(({ page }) => page ?? "/"));
  const when = [
    item.visits?.some(({ scenario }) => scenario === "default") &&
      "before you choose",
    item.visits?.some(({ scenario }) => scenario === "rejected") &&
      "after rejecting",
    item.visits?.some(({ scenario }) => scenario === "accepted") &&
      "after accepting",
  ].filter(Boolean);
  return (
    <div className="grid gap-2.5 text-sm">
      <div className="flex items-center gap-3">
        <Avatar className="shrink-0">
          <SiteIcon
            host={item.label}
            label={item.service?.vendor ?? undefined}
          />
        </Avatar>
        <span className="grid min-w-0">
          <strong className="truncate leading-tight">{title}</strong>
          {title !== item.label && (
            <span className="truncate text-xs text-muted">{item.label}</span>
          )}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {item.service && (
          <Chip color={servicePurposeTone[item.service.purpose]} variant="soft">
            {servicePurposeLabels[item.service.purpose]}
          </Chip>
        )}
        {item.service?.outsideEu && <Chip>Outside the EU</Chip>}
        <Chip>{flowEvidenceLabels[flowEvidence(item)]}</Chip>
      </div>
      <p className="leading-relaxed">{text}</p>
      {item.visits && when.length > 0 && (
        <p className="text-xs text-muted">
          Seen on {pages.size === 1 ? "1 page" : pages.size + " pages"},{" "}
          {when.join(" and ")}.
        </p>
      )}
      {provider && (
        <a
          className={linkVariants().base({ className: "text-xs" })}
          href={provider.source}
          rel="noreferrer"
        >
          About {provider.name}
        </a>
      )}
    </div>
  );
}

const domainLike = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i;

/** Favicon through our own endpoint, so the visitor never contacts the host. */
function SiteIcon({
  host,
  src,
  fallback = "globe",
  label,
  className,
  size = 22,
}: {
  host: string;
  src?: string;
  fallback?: "globe" | "policy";
  /** Company or site name for the letter placeholder. */
  label?: string;
  className?: string;
  size?: number;
}) {
  const name = host.toLowerCase().replace(/^www\./, "");
  const url =
    src ??
    bundledSiteFavicon(name) ??
    (domainLike.test(name)
      ? "/api/v1/domains/" + encodeURIComponent(name) + "/favicon"
      : undefined);
  const [failed, setFailed] = useState<string>();
  if (url && failed !== url)
    return (
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className={className ?? "size-[45%] rounded-sm object-contain"}
        onError={() => setFailed(url)}
      />
    );
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      {fallback === "policy" ? (
        <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6" />
      ) : (
        // No favicon: the first letter of the company or domain.
        <text
          x="12"
          y="17.2"
          textAnchor="middle"
          fill="currentColor"
          stroke="none"
          fontSize="15"
          fontWeight="700"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          {(label ?? host)
            .replace(/^www\./i, "")
            .match(/[\p{L}\p{N}]/u)?.[0]
            ?.toUpperCase() ?? "?"}
        </text>
      )}
    </svg>
  );
}

export function Flow({
  host,
  recipients,
  favicon,
  direction = "outgoing",
  illustrative = false,
}: {
  host: string;
  recipients: FlowDestination[];
  favicon?: string;
  direction?: "incoming" | "outgoing";
  illustrative?: boolean;
}) {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState<number>();
  const [touchPan, setTouchPan] = useState(false);
  const helpId = useId();
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [selected, setSelected] = useState(0);
  const [card, setCard] = useState<string | null>(null);
  // A clicked or tapped node keeps its card open (touch has no hover) until
  // the visitor taps elsewhere, presses Escape or picks another node.
  const [pinned, setPinnedState] = useState<string | null>(null);
  // Read in the card's close handler, which can run in the same tick as a
  // click that pins it, before the state above has re-rendered.
  const pinnedRef = useRef<string | null>(null);
  const setPinned = (label: string | null) => {
    pinnedRef.current = label;
    setPinnedState(label);
  };
  useEffect(() => {
    if (!pinned) return;
    const close = () => {
      setPinned(null);
      setCard(null);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target?.closest(".hover-card__content, .flow-destination")) return;
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [pinned]);
  const ready = useClientReady();
  const [group, setGroup] = useState(0);
  const [leafReferences, setLeafReferences] = useState<{
    provider: string;
    sites: ProviderReference[];
  }>();
  const [path, setPath] = useState<
    {
      host: string;
      favicon?: string;
      connections: FlowDestination[];
      references: ProviderReference[];
      previous: {
        group: number;
        selected: number;
        pan: { x: number; y: number };
      };
    }[]
  >([]);
  const related = path.at(-1);
  const incoming = direction === "incoming" && !related;
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const currentHost = related?.host ?? host;
  const currentFavicon = related ? related.favicon : favicon;
  const connections = related?.connections ?? recipients;
  const active = connections[selected];
  if (!active)
    return (
      <p>Recipient connections could not be established from this scan.</p>
    );
  const provider = providerDescriptions.get(
    active.label.toLowerCase().replace(/^www\./, ""),
  );
  const otherScans =
    leafReferences?.provider === active.label
      ? leafReferences.sites
      : (related?.references ?? []);
  const visited = [host, ...path.map((entry) => entry.host)];
  // Every connection is drawn: concentric rings holding 6, 12, 18, … nodes.
  const visible = connections;
  const rings: number[] = [];
  for (let left = visible.length, k = 0; left > 0; k++) {
    const take = Math.min(left, 6 + 4 * k);
    rings.push(take);
    left -= take;
  }
  const outer = rings.length ? 26 + 20 * (rings.length - 1) : 0;
  const points = rings.flatMap((take, k) => {
    const radius = rings.length === 1 ? 32 : 26 + 20 * k;
    return Array.from({ length: take }, (_, index) => {
      // A different phase per ring keeps every spoke on its own angle, so no
      // line to an outer node runs underneath an inner one.
      const angle =
        (take <= 2 ? -Math.PI / 4 : -Math.PI / 2) +
        ((k * 0.381966) % 1) * ((2 * Math.PI) / take) +
        (2 * Math.PI * index) / take;
      return {
        // Match CSS percentage precision across the server and browser engines.
        x: Number((50 + radius * Math.cos(angle)).toFixed(4)),
        y: Number((50 + radius * 1.04 * Math.sin(angle)).toFixed(4)),
      };
    });
  });
  // Start zoomed out just enough for the outer ring to fit.
  const fitZoom = Math.max(0.55, Math.min(1, 40 / Math.max(outer, 1)));
  const scale = zoom ?? fitZoom;
  function moveGraph(target: HTMLElement, x: number, y: number) {
    const bound = (value: number, limit: number) =>
      Math.max(-limit, Math.min(limit, value));
    setPan({
      x: bound(x, target.clientWidth * 0.65 * scale),
      y: bound(y, target.clientHeight * 0.65 * scale),
    });
  }
  // Opens the provider's own scan as the next step of the graph.
  const expandProvider = async (item: FlowDestination) => {
    setLoading(true);
    setNotice("");
    try {
      const response = await fetch(
        "/api/v1/domains/" + encodeURIComponent(item.label) + "/connections",
      );
      if (!response.ok) {
        setNotice(
          response.status === 404
            ? "No published scan for this provider yet."
            : "This provider scan could not be opened.",
        );
        return;
      }
      const result: {
        domain: string;
        scanId: string | null;
        favicon?: string;
        references?: ProviderReference[];
        destinations: {
          label: string;
          declaredEvidenceId?: string;
          observedEvidenceId?: string;
        }[];
      } = await response.json();
      if (visited.includes(result.domain)) {
        setNotice(
          "This provider is already in the connection path. Use Back to return to it.",
        );
        return;
      }
      if (!result.destinations.length) {
        setLeafReferences({
          provider: item.label,
          sites: (result.references ?? []).filter(
            ({ domain }) => domain !== currentHost,
          ),
        });
        setNotice(
          result.scanId
            ? "The provider’s scan has no recorded onward connections."
            : "No scan of the provider itself is available.",
        );
        return;
      }
      setGroup(0);
      setZoom(undefined);
      setLeafReferences(undefined);
      setSelected(0);
      setPan({ x: 0, y: 0 });
      setPath([
        ...path,
        {
          host: result.domain,
          favicon: result.favicon,
          previous: { group, selected, pan },
          references: (result.references ?? []).filter(
            ({ domain }) => domain !== currentHost,
          ),
          connections: result.destinations.map(
            ({ label, declaredEvidenceId, observedEvidenceId }) => ({
              label,
              declared: Boolean(declaredEvidenceId),
              observed: Boolean(observedEvidenceId),
              evidenceIds: [],
              explanation: [
                declaredEvidenceId &&
                  "The provider's privacy policy names this destination.",
                observedEvidenceId &&
                  "A browser visit to the provider attempted a request to this domain.",
              ]
                .filter(Boolean)
                .join(" "),
              relatedSources: [
                {
                  id: declaredEvidenceId,
                  label: "View policy evidence",
                },
                {
                  id: observedEvidenceId,
                  label: "View browser evidence",
                },
              ].flatMap(({ id, label }) =>
                id
                  ? [
                      {
                        href: `/report/${result.domain}?scan=${result.scanId}#evidence-${id}`,
                        label,
                      },
                    ]
                  : [],
              ),
            }),
          ),
        },
      ]);
    } catch {
      setNotice("This provider scan could not be opened.");
    } finally {
      setLoading(false);
    }
  };
  // Everything about one connection, shown in its card over the graph so
  // picking another one never needs scrolling.
  const details = (item: FlowDestination) => (
    <div className="grid gap-3">
      <DestinationCard item={item} currentHost={currentHost} />
      {item.label.includes(".") && (
        <div className="flex flex-wrap gap-2">
          <a
            className={buttonVariants({
              size: "sm",
              variant: "secondary",
              className: "no-underline",
            })}
            href={"/report/" + encodeURIComponent(item.label)}
          >
            Full report
          </a>
          <Button
            size="sm"
            variant="tertiary"
            isDisabled={loading}
            onPress={() => {
              setSelected(connections.indexOf(item));
              void expandProvider(item);
            }}
          >
            {loading
              ? "Opening scan…"
              : incoming
                ? "Expand website scan"
                : "Show its connections"}
          </Button>
        </div>
      )}
      <SourceLinks item={item} />
      {item.relatedSources?.map(({ href, label }) => (
        <a
          key={href}
          className={linkVariants().base({ className: "text-xs" })}
          href={href}
        >
          {label}
        </a>
      ))}
      {notice && connections[selected] === item && (
        <p className="text-xs text-muted">{notice}</p>
      )}
    </div>
  );
  const zoomBy = (factor: number) =>
    setZoom(Math.min(2.5, Math.max(0.35, scale * factor)));
  const network = (
    <div
      className="flow-network relative h-[clamp(26rem,60vw,40rem)] cursor-grab touch-pan-y overflow-hidden rounded-2xl border border-separator bg-surface-secondary bg-[radial-gradient(circle,color-mix(in_oklab,var(--muted)_28%,transparent)_1px,transparent_1.5px)] bg-size-[22px_22px] select-none focus-visible:outline-2 focus-visible:-outline-offset-2 active:cursor-grabbing data-touch-pan:touch-none"
      role="group"
      aria-label="Website connection network"
      aria-describedby={helpId}
      tabIndex={0}
      data-touch-pan={touchPan || undefined}
      onPointerDown={(event) => {
        if (
          event.button !== 0 ||
          (event.pointerType === "touch" && !touchPan) ||
          (event.target as Element).closest("button")
        )
          return;
        drag.current = {
          id: event.pointerId,
          x: event.clientX - pan.x,
          y: event.clientY - pan.y,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start?.id !== event.pointerId) return;
        moveGraph(
          event.currentTarget,
          event.clientX - start.x,
          event.clientY - start.y,
        );
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onWheel={(event) => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        zoomBy(event.deltaY < 0 ? 1.15 : 1 / 1.15);
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const directions: Record<string, [number, number]> = {
          ArrowLeft: [-40, 0],
          ArrowRight: [40, 0],
          ArrowUp: [0, -40],
          ArrowDown: [0, 40],
        };
        const direction = directions[event.key];
        if (!direction) return;
        event.preventDefault();
        moveGraph(
          event.currentTarget,
          pan.x + direction[0],
          pan.y + direction[1],
        );
      }}
    >
      <div
        className="flow-viewport absolute inset-0"
        style={{
          translate: `${pan.x}px ${pan.y}px`,
          scale: String(scale),
          transformOrigin: "50% 50%",
        }}
      >
        <svg
          className="flow-lines absolute inset-0 size-full overflow-visible stroke-muted opacity-65 [&_[data-evidence=observed]]:stroke-accent [&_[data-evidence=both]]:stroke-accent"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {incoming && (
            <defs>
              <marker
                id={helpId + "-arrow"}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M0 1l7 3-7 3" fill="none" stroke="context-stroke" />
              </marker>
            </defs>
          )}
          {points.map(({ x, y }, index) => (
            <line
              key={index}
              x1={incoming ? x : 50}
              y1={incoming ? y : 50}
              x2={incoming ? 50 + (x - 50) * 0.35 : x}
              y2={incoming ? 50 + (y - 50) * 0.35 : y}
              markerEnd={
                incoming && index < visible.length
                  ? `url(#${helpId}-arrow)`
                  : undefined
              }
              data-evidence={flowEvidence(visible[index])}
              strokeDasharray={
                visible[index]?.declared
                  ? visible[index].observed
                    ? "8 3 2 3"
                    : "2 5"
                  : "7 5"
              }
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {/* Same shape as the recipients: icon in the bubble, name below it. */}
        <strong className="flow-root absolute top-1/2 left-1/2 grid size-[clamp(3.2rem,8vw,4.75rem)] -translate-1/2 place-items-center rounded-full border-2 border-accent bg-surface">
          <SiteIcon
            host={currentHost}
            src={currentFavicon}
            className="size-[55%] object-contain"
            size={28}
          />
          <span className="flow-root-label pointer-events-none absolute top-full left-1/2 mt-1.5 w-max max-w-[14rem] -translate-x-1/2 truncate text-sm font-semibold">
            {currentHost}
          </span>
        </strong>
        {visible.map((item, index) => (
          <div
            key={item.label}
            className="absolute -translate-1/2"
            style={{
              left: points[index].x + "%",
              top: points[index].y + "%",
            }}
          >
            <HoverCard
              openDelay={250}
              closeDelay={150}
              open={card === item.label}
              onOpenChange={(open) =>
                setCard((current) =>
                  open
                    ? item.label
                    : current === item.label
                      ? pinnedRef.current
                      : current,
                )
              }
            >
              <HoverCard.Trigger className="inline-flex">
                <Button
                  size="sm"
                  aria-pressed={selected === index}
                  aria-label={item.label}
                  aria-describedby={helpId + "-" + flowEvidence(item)}
                  variant={selected === index ? "primary" : "secondary"}
                  className="flow-destination relative text-center leading-tight whitespace-normal wrap-anywhere rounded-full p-0 size-[clamp(2.8rem,6vw,3.75rem)]"
                  isDisabled={!ready || loading}
                  onPress={() => {
                    setNotice("");
                    setSelected(index);
                    setCard(item.label);
                    setPinned(item.label);
                  }}
                >
                  <SiteIcon
                    host={item.label}
                    label={item.service?.vendor ?? undefined}
                    fallback={
                      item.declared && !item.observed ? "policy" : "globe"
                    }
                  />
                  <span
                    className="flow-label pointer-events-none absolute top-full left-1/2 mt-1.5 w-max max-w-[min(31vw,13rem)] -translate-x-1/2 truncate text-xs leading-tight text-foreground"
                    aria-hidden="true"
                  >
                    {item.label}
                  </span>
                </Button>
              </HoverCard.Trigger>
              <HoverCard.Content
                placement="bottom"
                className="max-h-[min(28rem,70vh)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto"
                aria-label={item.label}
              >
                <HoverCard.Arrow />
                {details(item)}
              </HoverCard.Content>
            </HoverCard>
          </div>
        ))}
      </div>
      <div className="flow-reset absolute! right-2 bottom-2 flex gap-1">
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          aria-label="Zoom out"
          onPress={() => zoomBy(1 / 1.25)}
        >
          −
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          aria-label="Zoom in"
          onPress={() => zoomBy(1.25)}
        >
          +
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          aria-label="Fit to view"
          onPress={() => {
            setPan({ x: 0, y: 0 });
            setZoom(undefined);
          }}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
          </svg>
        </Button>
      </div>
    </div>
  );
  if (illustrative)
    return (
      <div
        inert
        aria-hidden="true"
        className="[&_.flow-network]:h-48! [&_.flow-reset]:hidden [&_.flow-root]:size-9! [&_.flow-root-label]:text-[.66rem] [&_.flow-label]:text-[.66rem] [&_.flow-destination]:size-8!"
      >
        {network}
      </div>
    );
  return (
    <>
      <Button
        size="sm"
        variant={touchPan ? "primary" : "secondary"}
        className="flow-touch-toggle hidden! [@media(any-pointer:coarse)]:inline-flex! min-h-11"
        onPress={() => setTouchPan(!touchPan)}
      >
        {touchPan ? "Stop dragging" : "Drag graph"}
      </Button>
      {network}
      <p className="text-sm text-muted" id={helpId}>
        <span className="flow-pointer-help [@media(any-pointer:coarse)]:hidden">
          Drag to move, Ctrl + scroll to zoom.{" "}
        </span>
        <span className="flow-touch-help hidden [@media(any-pointer:coarse)]:inline">
          Use Drag graph to move around.{" "}
        </span>
        Select a connection to see its evidence.
      </p>
      <ul
        className="flow-legend my-2 flex list-none flex-wrap gap-x-4 gap-y-1 text-xs text-muted [&_li]:inline-flex [&_li]:items-center [&_li]:gap-1.5"
        aria-label="Connection evidence"
      >
        {[...new Set(connections.map(flowEvidence))].map((kind) => (
          <li key={kind} id={helpId + "-" + kind} data-evidence={kind}>
            {flowEvidenceLabels[kind]}
          </li>
        ))}
      </ul>
      {related && (
        <p
          className="flow-path mt-4 flex flex-wrap items-center gap-3 [&_strong]:rounded-lg [&_strong]:bg-surface-secondary [&_strong]:px-2 [&_strong]:py-1"
          aria-label="Connection path"
        >
          {visited.map((step, index) => (
            <span key={step}>
              {index > 0 && <span aria-hidden="true"> → </span>}
              {step}
            </span>
          ))}
        </p>
      )}
      {related && (
        <Button
          size="sm"
          variant="ghost"
          isDisabled={loading}
          onPress={() => {
            setPath(path.slice(0, -1));
            setGroup(related.previous.group);
            setSelected(related.previous.selected);
            setPan(related.previous.pan);
            setNotice("");
          }}
        >
          Back to {visited[visited.length - 2]}
        </Button>
      )}

      {otherScans.length > 0 && (
        <section className="mt-8" aria-label="Other scans with this provider">
          <h3 className="text-base font-semibold">
            Other scans with this provider
          </h3>
          <ul className="space-y-2 [&_li]:border-b [&_li]:border-separator [&_li]:py-2 [&_li]:target:bg-accent/10 [&_summary]:cursor-pointer">
            {otherScans.map(({ domain, scanId, evidenceId, responded }) => (
              <li key={domain}>
                <a
                  className={linkVariants().base()}
                  href={`/report/${domain}?scan=${scanId}#evidence-${evidenceId}`}
                >
                  {domain}
                </a>
                {responded && <p>Response recorded</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function ScoreHistoryChart({
  data,
}: {
  data: { id: string; date: string; score: number | null }[];
}) {
  const timeZone = useTimeZone();
  if (data.filter(({ score }) => score !== null).length < 2) return null;
  const shortDate = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone,
  });
  const fullDate = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
  const chartData = data.map(({ date, score }) => {
    const point: Record<string, number> = { date: Date.parse(date) };
    if (score !== null) point.score = score;
    return point;
  });
  // Pressing a point opens the report as it was at that scan.
  const open = (state: unknown) => {
    const index = Number(
      (
        state as {
          activeTooltipIndex?: number | string;
          activeIndex?: number | string;
        }
      )?.activeTooltipIndex ??
        (state as { activeIndex?: number | string })?.activeIndex,
    );
    const point = data[index];
    if (point && point.score !== null) location.assign("?scan=" + point.id);
  };
  return (
    <div
      className="score-history-chart"
      role="group"
      aria-label="Privacy score over time"
    >
      <h3 className="text-base font-semibold">Privacy score over time</h3>
      <p className="text-xs text-muted">
        Press a point to see the report as it was then.
      </p>
      <LineChart
        data={chartData}
        height={200}
        onClick={open}
        className="cursor-pointer"
      >
        <LineChart.Grid vertical={false} />
        <LineChart.XAxis
          dataKey="date"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(date: number) => shortDate.format(date)}
          tickMargin={8}
          minTickGap={24}
        />
        <LineChart.YAxis
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          width={32}
        />
        <LineChart.Line
          name="Privacy score"
          dataKey="score"
          stroke="var(--accent)"
          strokeWidth={2}
          type="linear"
          connectNulls={false}
          dot={{ r: 3 }}
          activeDot={{ r: 6 }}
          isAnimationActive={false}
        />
        <LineChart.Tooltip
          content={<LineChart.TooltipContent />}
          labelFormatter={(date) =>
            typeof date === "number" ? fullDate.format(date) : date
          }
        />
      </LineChart>
      {data.some(({ score }) => score === null) && (
        <p className="text-sm text-muted">Gaps are scans without a score.</p>
      )}
    </div>
  );
}

export function ReportContent({
  proFeatures = [],
  host,
  report,
  score,
  headlineScenario = "accepted",
  defaultScore = headlineScenario === "default" ? score : null,
  practices = [],
  summaryClaims,
  acceptAllVisitId,
  otherWarnings,
  correctedRating,
  current,
  blocked = false,
  queuePosition,
  scansPaused,
  scanCost,
  boost,
  keepUpdated,
  saved,
  browserScan,
  activeStages,
  previousRewardedScan,
  scanAvailable,
  history,
  scanCount = 0,
  historyUnlock,
  archived,
  advanced,
  advancedAvailable,
  browserVisits,
  consentDifference,
  benchmark,
  contentPages,
  pageDifference,
  defaultBrowserObserved,
  policyHighlights,
  adPreview,
  adSlots,
  sampleAdUnit,
  rewardTest,
  minimizeData,
  changes,
  comparison,
  reportProblem,
  pdfDownload,
}: {
  /** The Report action shown with Rescan and Compare. */
  reportProblem?: ReactNode;
  /** The Pro PDF download, shown with Rescan and Compare. */
  pdfDownload?: ReactNode;
  /** Counted on the server from the full scan, for the Pro preview. */
  proFeatures?: ProFeature[];
  host: string;
  report?: ScanReport;
  score: Score | null;
  headlineScenario?: DataPractice["scenario"];
  defaultScore?: Score | null;
  practices?: PracticeTakeaway[];
  summaryClaims: SummaryClaim[];
  acceptAllVisitId?: string;
  otherWarnings?: Score["adjustments"];
  correctedRating?: { previous: number | null; date: string; reason: string };
  current?: string;
  /** The latest scan was refused by the site's bot protection. */
  blocked?: boolean;
  /** 1 = next to start, while the scan waits. */
  queuePosition?: number;
  /** No worker can scan right now (no AI key, or the worker is down). */
  scansPaused?: boolean;
  /** What requesting a scan costs this visitor; absent while points are off. */
  scanCost?: Parameters<typeof RequestScan>[0]["cost"];
  /** Points to skip the scan queue, for signed-in visitors. */
  boost?: { scanId: string; balance: number; freeLeft?: number };
  /** Watching: scheduled rechecks paid in points, or Pro's included weekly ones. */
  keepUpdated?: {
    watching: boolean;
    mode: "pro" | "points";
    balance: number;
    included?: { used: number; limit: number };
    schedule?: WatchSchedule;
  };
  /** Free saving to the library, for signed-in visitors. */
  saved?: boolean;
  /** Set when the site blocks the scanner: run it in a visitor's browser. */
  browserScan?: {
    signedIn: boolean;
    pendingUploads: number;
    extensionUrl?: string;
  };
  activeStages?: readonly ScanStage[];
  previousRewardedScan?: string;
  scanAvailable: boolean;
  /** Completed scans of the site (up to 20), shown when the history itself is Pro. */
  scanCount?: number;
  history: {
    id: string;
    date: string;
    state: string;
    rating?: Pick<Score, "score" | "grade"> & ScoringRules;
    /** The reader can open this scan's advanced report. */
    unlocked?: boolean;
  }[];
  /** For readers without Pro: what unlocking a past scan takes. */
  historyUnlock?: {
    signedIn: boolean;
    balance: number;
    pastCost: number;
    latestCost: number;
  };
  archived: boolean;
  advanced: boolean;
  advancedAvailable: boolean;
  consentDifference?: ReturnType<typeof compareConsentDestinations>;
  benchmark?: ReportBenchmark;
  contentPages?: PublicContentPageSample;
  pageDifference?: { text: string; evidenceId: string };
  browserVisits: {
    id: string;
    scenario: string;
    url?: string;
    finalPageKnown?: boolean;
    requests: number;
    cookies: number;
    storage?: { localEntries: number; sessionEntries: number };
    requestInspection?: {
      examined: number;
      matched: number;
      limitReached: boolean;
    };
    outside: number;
  }[];
  defaultBrowserObserved: boolean;
  policyHighlights: ReturnType<typeof publicPolicyHighlights>;
  adPreview: boolean;
  /** AdSense unit ids for non-Pro visitors (DATADEAL_ADSENSE=true). */
  adSlots?: AdSenseSlots;
  /** Google's sample GPT unit (local development only). */
  sampleAdUnit?: string;
  rewardTest?: {
    host: string;
    scanId: string;
    game?: boolean;
    /** Offer the sample rewarded ad (local development only). */
    ads?: boolean;
    signedIn?: boolean;
    pointBalance?: number;
  };
  minimizeData: boolean;
  comparison?: ScanComparison;
  changes:
    | {
        evidenceId: string;
        url: string;
        kind: string;
        passage?: { before: string; after: string };
      }[]
    | null;
}) {
  useEffect(() => {
    const revealEvidence = () => {
      const id = window.location.hash.slice(1);
      if (!id.startsWith("evidence-")) return;
      const source = document.getElementById(id);
      let disclosure = source?.closest("details");
      while (disclosure) {
        disclosure.open = true;
        disclosure = disclosure.parentElement?.closest("details");
      }
      source?.scrollIntoView({ block: "nearest" });
    };
    revealEvidence();
    window.addEventListener("hashchange", revealEvidence);
    return () => window.removeEventListener("hashchange", revealEvidence);
  }, []);
  const findings = [...(score?.adjustments ?? [])];
  for (const item of otherWarnings ?? []) {
    if (
      critical(item) &&
      !findings.some(
        (known) =>
          known.rule === item.rule &&
          known.evidenceIds.length === item.evidenceIds.length &&
          item.evidenceIds.every((id) => known.evidenceIds.includes(id)),
      )
    )
      findings.push(item);
  }
  const requestFindings = publicRequestFindings(report);
  const providerDisclosures = publicProviderDisclosures(report);
  const analytics = selfHostedAnalyticsDisclosure(report);
  const attemptedDestinations = new Map<string, DestinationVisit[]>();
  const visitLabels = {
    default: "Default visit",
    rejected: "Reject visit",
    accepted: "Accept visit",
  };
  function recordVisit(source: ReportEvidence, label: string, page?: string) {
    const observation = source.observation;
    if (
      observation?.type !== "browser_consent_counts" &&
      observation?.type !== "browser_content_page"
    )
      return;
    for (const domain of observation.externalDomains) {
      // Keyed like the shared connections: by registrable domain.
      const key = registrableDomain(domain);
      const citations = attemptedDestinations.get(key) ?? [];
      citations.push({
        evidenceId: source.id,
        label,
        scenario: source.consentScenario,
        page,
        afterChoice:
          observation.afterChoice?.externalDomains.includes(domain) ?? false,
        responded: observation.responseDomains?.includes(domain) ?? false,
      });
      attemptedDestinations.set(key, citations);
    }
  }
  for (const source of report?.evidence ?? []) {
    if (
      source.scanId === report?.id &&
      source.kind === "observed_technical" &&
      source.observation?.type === "browser_consent_counts" &&
      source.observation.finalPageKnown !== false &&
      (!report?.consentCoverage ||
        (source.consentScenario &&
          report.consentCoverage[source.consentScenario] === "measured"))
    )
      recordVisit(
        source,
        source.consentScenario
          ? visitLabels[source.consentScenario]
          : "Browser visit",
      );
  }
  for (const { source, landed } of measuredContentVisits(report)) {
    recordVisit(
      source,
      visitLabels[source.consentScenario!] + " · " + landed.pathname,
      landed.pathname,
    );
  }
  const services = recipientServices(report?.storageInventory);
  // The site's own Plausible instance, when its policy names the host.
  let plausibleHost: string | undefined;
  // Which outside sites the graph shows comes from the shared connection
  // rules, the same ones the insights network uses; the visits above only
  // add detail to each.
  const headings = new Map(
    (report?.evidence ?? []).flatMap((source) =>
      source.observation?.type === "policy_section"
        ? [[source.id, source.observation.heading] as const]
        : [],
    ),
  );
  const flowDestinations: FlowDestination[] = (
    report ? siteConnections(report) : []
  ).map((connection) => ({
    label: connection.domain,
    evidenceIds: [
      ...connection.observedEvidenceIds,
      ...connection.declaredEvidenceIds,
    ],
    visits: attemptedDestinations.get(connection.domain),
    observed: connection.observed || undefined,
    declared: connection.declared || undefined,
    explanation: connection.observed
      ? ""
      : `Named in the policy under “${headings.get(connection.declaredEvidenceIds[0]) ?? "its recipients"}”. Not seen during the visit.`,
    service: services.get(connection.domain),
  }));
  for (const source of report?.evidence ?? []) {
    if (
      source.scanId !== report?.id ||
      source.kind !== "declared_first_party" ||
      source.observation?.type !== "policy_section"
    )
      continue;
    const localPlausible = selfHostedPlausible(source.excerpt);
    const selfHostedService =
      source.observation.topic === "purpose"
        ? source.excerpt.match(
            /\bself-hosted ((?!Plausible\b)[a-z ]{1,80}) instance at ([a-z0-9.-]+\.[a-z]{2,})\b/i,
          )
        : undefined;
    const selfHosted =
      localPlausible?.match(
        /\b(?:instance at|unter|erreichbar unter)\s+(?:https:\/\/)?([a-z0-9.-]+\.[a-z]{2,})\b/i,
      )?.[1] ?? selfHostedService?.[2];
    // Outside recipients the policy names are already in the shared
    // connections; only the site's own self-hosted service is added here.
    const hosts = new Set<string>();
    if (selfHosted?.endsWith("." + host)) hosts.add(selfHosted);
    if (localPlausible && selfHosted) plausibleHost ??= selfHosted;
    for (const label of hosts) {
      const existing = flowDestinations.find(
        (destination) => destination.label === label,
      );
      if (existing) {
        existing.evidenceIds.push(source.id);
        existing.declared = true;
      } else {
        flowDestinations.push({
          label,
          explanation:
            label === selfHosted
              ? `The policy says the site runs its own ${localPlausible ? "Plausible" : selfHostedService?.[1]} instance on this subdomain. `
              : `Named in the policy under “${source.observation.heading}”. Not seen during the visit.`,
          evidenceIds: [source.id],
          declared: true,
        });
      }
    }
  }
  for (const finding of requestFindings) {
    const fields = report?.evidence.find(
      (item) => item.id === finding.evidenceId,
    )?.observation;
    if (fields?.type !== "browser_request_fields") continue;
    const label =
      fields.relation === "cross_site"
        ? registrableDomain(finding.destination)
        : fields.signature === "plausible_event"
          ? (plausibleHost ?? "Site analytics")
          : "Site requests";
    const destination = flowDestinations.find((item) => item.label === label);
    if (destination) {
      if (!destination.explanation.includes(finding.text))
        destination.explanation += " " + finding.text;
      destination.evidenceIds.push(finding.evidenceId);
      // Named in the policy and now seen in the browser: one node, both.
      destination.observed = true;
      if (label === plausibleHost)
        destination.service ??= {
          vendor: "Plausible (self-hosted)",
          purpose: "analytics",
          reason:
            "The site's own Plausible Analytics instance. It counts visits without cookies, and the data stays with the site instead of going to an analytics company.",
        };
    } else {
      flowDestinations.push({
        label,
        explanation: finding.text,
        observed: true,
        evidenceIds: [finding.evidenceId],
      });
    }
  }
  for (const provider of providerDisclosures) {
    const target = provider.providerHost.replace(/^www\./, "");
    const node = flowDestinations.find(
      (item) =>
        item.declared &&
        item.evidenceIds.includes(provider.referringEvidenceId) &&
        (item.label === target || item.label.endsWith("." + target)),
    );
    if (!node) continue;
    node.relatedSources ??= [];
    node.relatedSources.push({
      href: "#evidence-" + provider.evidenceId,
      label: "Provider disclosure: " + (provider.excerpt ?? provider.section),
    });
  }
  const policyTopics =
    report?.evidence.flatMap((source) => {
      const section = source.observation;
      return section?.type === "policy_section" && section.topic
        ? [
            {
              id: source.id,
              topic: section.topic,
              heading: section.heading,
              excerpt: source.excerpt,
              url: source.url,
            },
          ]
        : [];
    }) ?? [];
  const hasPolicy =
    findings.some((item) => item.rule === "policy_available") ||
    Boolean(
      report?.evidence.some(
        (source) =>
          isPolicyDocument(source) &&
          source.observation?.type === "policy_section",
      ),
    );
  const savedPolicyBrief =
    report?.policyBrief ?? report?.policySummaryAddendum?.items;
  const measuredDefaultVisit = browserVisits.find(
    ({ scenario }) => scenario === "default",
  );
  const homepageAcceptedVisit = browserVisits.find(
    ({ scenario }) => scenario === "accepted",
  );
  const homepageRejectedVisit = browserVisits.find(
    ({ scenario }) => scenario === "rejected",
  );
  const measuredChoices = consentChoices.filter(
    ([scenario]) =>
      browserVisits.some((visit) => visit.scenario === scenario) ||
      report?.consentCoverage?.[scenario] === "measured",
  );
  const missingChoices = consentChoices.filter(
    ([scenario]) =>
      !measuredChoices.some(([measured]) => scenario === measured),
  );
  const coverageBody = browserVisits.length > 0 &&
    missingChoices.length > 0 && (
      <>
        <p>
          The recorded homepage visits are{" "}
          {measuredChoices.map(([, label]) => label.toLowerCase()).join(", ")}.
        </p>
        <dl className="text-sm text-muted">
          {missingChoices.map(([scenario, label]) => (
            <div key={scenario}>
              <dt>{label}</dt>
              <dd>{consentGap(report?.consentCoverage?.[scenario])}</dd>
            </div>
          ))}
        </dl>
      </>
    );
  const coverageDetails = coverageBody && (
    <ProviderDisclosure label="What wasn't tested">
      {coverageBody}
    </ProviderDisclosure>
  );
  const policyBrief = policyHighlights.slice(0, 3);
  const controls = findings.find((item) => item.rule === "optional_control");
  const disclosureIds = findings
    .map((item, index) => (critical(item) ? "finding-" + index : null))
    .filter((id) => id !== null);
  const grade = score?.grade ?? "Unrated";
  const [verdict] = ratingGuidance[grade];
  const hasUsableReport = Boolean(
    report &&
    score &&
    (score.score !== null ||
      practices.length > 0 ||
      hasPolicy ||
      defaultBrowserObserved ||
      findings.some(
        (item) =>
          item.rule !== "missing_information" && item.confidence !== "low",
      )),
  );
  const currentState = states.find((state) => state === current);
  const scanActive = isActiveScan(currentState);
  const policyOnly = Boolean(
    report && score?.score === null && hasPolicy && !defaultBrowserObserved,
  );
  const policyReviewedAt = report?.evidence.find(({ id }) =>
    findings.some(
      (item) =>
        item.rule === "policy_available" && item.evidenceIds.includes(id),
    ),
  )?.retrievedAt;
  const siteFavicon =
    bundledSiteFavicon(host) ??
    `/api/v1/domains/${encodeURIComponent(host)}/favicon`;
  const policyDocuments = report?.evidence.filter(isPolicyDocument) ?? [];
  const technicalSources =
    report?.evidence.filter((source) => !isPolicyDocument(source)) ?? [];
  const privacyDocumentIds = findings
    .filter((item) => item.rule === "policy_available")
    .flatMap((item) => item.evidenceIds);
  const sourceSection = report &&
    (policyOnly || !advanced || !hasUsableReport) && (
      <PublicSources
        evidence={
          advanced
            ? publicReportEvidence(report, [
                ...policyBrief.map(({ source }) => source),
                ...findings.flatMap(({ evidenceIds }) => evidenceIds),
                ...(changes?.map(({ evidenceId }) => evidenceId) ?? []),
              ])
            : report.evidence
        }
        privacyDocumentIds={privacyDocumentIds}
      />
    );
  const evidenceById = new Map(
    report?.evidence.map((source) => [source.id, source]),
  );
  const hasCitedAnalysis = policyBrief.some((item) =>
    savedPolicyBrief?.some(
      (saved) =>
        saved.source === item.source &&
        saved.quote &&
        saved.topic === item.topic &&
        saved.quote === item.quote &&
        evidenceById.get(item.source)?.excerpt.includes(saved.quote),
    ),
  );
  const summaryHeading = (
    <div className="report-summary-heading flex items-center gap-2">
      <ReportIcon name={hasCitedAnalysis ? "sparkle" : "policy"} />
      <h2 className="text-lg font-semibold" id="review-summary-title">
        {hasCitedAnalysis ? "AI analysis" : "Scan summary"}
      </h2>
    </div>
  );
  const headlineVisit = browserVisits.find(
    (v) => v.id === (score?.noChoiceEvidence?.visitIds[0] ?? acceptAllVisitId),
  );
  const visitSnapshot = headlineVisit && (
    <Card
      render={(props) => <section {...props} />}
      className="report-visit-snapshot grid min-w-0 gap-3 sm:p-6"
      aria-labelledby="visit-snapshot-title"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-muted">
          <ReportIcon name="glance" />
          <h2
            className="text-base font-semibold text-foreground"
            id="visit-snapshot-title"
          >
            {score?.noChoiceEvidence
              ? "Signed-out homepage visit"
              : "Accept-all visit"}
          </h2>
        </div>
        <a
          className={buttonVariants({
            size: "sm",
            variant: "tertiary",
            className: "shrink-0 no-underline",
          })}
          href={"#evidence-" + headlineVisit.id}
          aria-haspopup="dialog"
        >
          Visit evidence
        </a>
      </div>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["Requests", String(headlineVisit.requests)],
            [
              "Outside domains",
              headlineVisit.outside === 20
                ? "20+"
                : String(headlineVisit.outside),
            ],
            ["Cookies at end", String(headlineVisit.cookies)],
            [
              "Storage entries",
              headlineVisit.storage
                ? String(
                    headlineVisit.storage.localEntries +
                      headlineVisit.storage.sessionEntries,
                  )
                : "–",
            ],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} variant="secondary" className="gap-0 px-3 py-2.5">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
          </Card>
        ))}
      </dl>
    </Card>
  );
  const analysisOverview = (summaryClaims.length > 0 || visitSnapshot) && (
    <div className="report-analysis-overview grid grid-cols-[minmax(0,1fr)] gap-3">
      {summaryClaims.length > 0 && (
        <Card
          role="region"
          className="report-plain-summary min-w-0 gap-3 border border-border p-5 data-[ai=true]:border-accent/25 data-[ai=true]:shadow-sm sm:p-6 [&>p]:text-[.93rem] [&>p]:leading-relaxed sm:[&>p]:text-base"
          data-ai={hasCitedAnalysis || undefined}
          aria-labelledby="review-summary-title"
        >
          {summaryHeading}
          <SummaryText claims={summaryClaims} />
        </Card>
      )}
      {visitSnapshot}
    </div>
  );
  const acceptedVisit = browserVisits.find(
    (visit) => visit.scenario === "accepted",
  );
  const acceptedScore = acceptedVisit && report?.acceptAllScoring;
  const rejectedVisit = browserVisits.find(
    (visit) => visit.scenario === "rejected",
  );
  const rejectedScore = rejectedVisit && report?.rejectedScoring;
  const signals =
    report && score?.score != null ? reportSignals(report, score) : undefined;
  const headlineLabel =
    score?.noChoiceEvidence || score?.headlineBasis === "no_choice_offered"
      ? noChoiceVisitLabel
      : score?.headlineBasis === "accept_untested"
        ? "Before any choice"
        : ratingLabels[headlineScenario];
  // Short enough for three tabs side by side on a phone.
  const tabLabels = {
    default: "Before choosing",
    rejected: "After rejecting",
    accepted: "After accepting",
  } as const;
  const scenarioRatings = [
    {
      scenario: "default" as const,
      rating: defaultScore,
      visit: measuredDefaultVisit,
    },
    ...(acceptedScore
      ? [
          {
            scenario: "accepted" as const,
            rating: acceptedScore,
            visit: acceptedVisit,
          },
        ]
      : []),
    ...(rejectedScore
      ? [
          {
            scenario: "rejected" as const,
            rating: rejectedScore,
            visit: rejectedVisit,
          },
        ]
      : []),
  ];
  const calculation = (rating: Score, scenario: DataPractice["scenario"]) => (
    <RatingCalculation
      key={scenario}
      score={rating}
      scenarioLabel={
        rating.noChoiceEvidence ? noChoiceVisitLabel : ratingLabels[scenario]
      }
      headline={headlineScenario === scenario}
      correctedRating={scenario === "default" ? correctedRating : undefined}
      evidenceById={evidenceById}
      practices={practices}
      untested={advanced ? undefined : coverageBody}
    />
  );
  const ratingComparison =
    advanced && scenarioRatings.length > 1 && score ? (
      <section className="mt-8" aria-labelledby="scenario-ratings-title">
        <h2 id="scenario-ratings-title" className="mb-2 text-xl font-semibold">
          How the score was calculated
        </h2>
        <p className="max-w-prose text-sm leading-relaxed text-muted">
          {score.noChoiceEvidence
            ? "The public rating covers signed-out pages where the browser detected no consent choice."
            : "The public rating uses the visit after accepting all optional cookies."}
        </p>
        {/* One calculation, one tab per cookie choice. */}
        <Tabs
          className="mt-3 w-full"
          variant="secondary"
          defaultSelectedKey={headlineScenario}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="Score by cookie choice" className="w-full">
              {[...scenarioRatings]
                // The public rating first.
                .sort(
                  (a, b) =>
                    Number(b.scenario === headlineScenario) -
                    Number(a.scenario === headlineScenario),
                )
                .map(({ scenario, rating }) => (
                  <Tabs.Tab
                    key={scenario}
                    id={scenario}
                    className="h-auto min-w-0 flex-1 px-1 py-2"
                  >
                    <span className="grid min-w-0 justify-items-center gap-0.5">
                      <span className="text-center text-xs text-muted">
                        {tabLabels[scenario]}
                      </span>
                      <span
                        data-rating={rating?.grade.toLowerCase()}
                        className="text-lg font-semibold text-[var(--rating,var(--muted))] tabular-nums"
                      >
                        {rating?.score ?? rating?.grade ?? "–"}
                      </span>
                    </span>
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
            </Tabs.List>
          </Tabs.ListContainer>
          {scenarioRatings.map(({ scenario, rating, visit }) => (
            <Tabs.Panel
              key={scenario}
              id={scenario}
              className="grid gap-3 pt-4"
            >
              {visit && evidenceById.has(visit.id) && (
                <a
                  className={buttonVariants({
                    size: "sm",
                    variant: "tertiary",
                    className: "justify-self-start no-underline",
                  })}
                  href={"#evidence-" + visit.id}
                  aria-haspopup="dialog"
                >
                  What this visit recorded
                </a>
              )}
              {rating &&
                (rating.score != null || scenario === headlineScenario) && (
                  <RatingCalculation
                    bare
                    score={scenario === headlineScenario ? score : rating}
                    scenarioLabel={ratingLabels[scenario]}
                    headline={scenario === headlineScenario}
                    correctedRating={
                      scenario === "default" ? correctedRating : undefined
                    }
                    evidenceById={evidenceById}
                    practices={practices}
                  />
                )}
            </Tabs.Panel>
          ))}
        </Tabs>
      </section>
    ) : score &&
      (score.score != null ||
        score.practiceAssessment?.ratings.length ||
        score.inventoryAssessment?.costs.length) ? (
      calculation(score, headlineScenario)
    ) : null;
  const observedSource =
    measuredDefaultVisit && evidenceById.get(measuredDefaultVisit.id);
  const homepageFinding = observedSource?.excerpt
    ? practices.find(
        (row) =>
          row.quietVisit &&
          !row.mismatch &&
          !row.unknowns.length &&
          row.scenario === "default" &&
          row.citations.length === 1 &&
          row.citations[0]?.id === observedSource.id,
      )
    : undefined;
  const browserFindings = practices.filter((row) => row !== homepageFinding);
  const hostingEvidence = report?.evidence.find(
    (e) => e.scanId === report.id && e.observation?.type === "hosting",
  );
  const hostingInfo =
    hostingEvidence?.observation?.type === "hosting"
      ? {
          evidenceId: hostingEvidence.id,
          host: hostingEvidence.observation.host,
          cdn: hostingEvidence.observation.cdn,
        }
      : undefined;
  const companies =
    headlineScenario === "accepted" && score?.inventoryAssessment
      ? companyFindings(
          report?.storageInventory,
          score.inventoryAssessment.costs,
          report?.domain ?? host,
          host,
          hostingInfo,
        )
      : [];
  const browserFindingsSection = (
    <>
      {companies.length ? (
        <CompanyFindings
          companies={companies}
          evidenceIds={[...evidenceById.keys()]}
        />
      ) : (
        <ContextFindings rows={browserFindings} />
      )}
    </>
  );
  const findingsRows: ObservationRow[] =
    observedSource && measuredDefaultVisit && observedSource.excerpt
      ? [
          {
            source: observedSource,
            title: "Before you choose cookies",
            kind: "Observed",
            detail: summarizeDefaultVisit({
              outside: measuredDefaultVisit.outside,
              noCookies: measuredDefaultVisit.cookies === 0,
              noStorage:
                measuredDefaultVisit.storage?.localEntries === 0 &&
                measuredDefaultVisit.storage.sessionEntries === 0,
            }),
            evidenceLabel: "Default visit evidence",
            quote: homepageFinding?.citations[0]?.quote,
          },
        ]
      : [];
  const pageSource =
    pageDifference && evidenceById.get(pageDifference.evidenceId);
  if (pageSource && pageDifference)
    findingsRows.push({
      source: pageSource,
      title: "Connections beyond the homepage",
      kind: "Observed",
      detail: pageDifference.text,
      evidenceLabel: "Sampled visit evidence",
    });
  for (const item of policyBrief) {
    const source = evidenceById.get(item.source);
    if (source?.kind !== "declared_first_party" || !source.excerpt) continue;
    const title = item.title ?? policyTopicLabels[item.topic];
    findingsRows.push({
      source,
      title: title === "Appointment booking" ? "Optional booking" : title,
      kind: "Policy",
      icon:
        title === "Contact form"
          ? "contact"
          : title === "Appointment booking"
            ? "calendar"
            : undefined,
      detail: item.text,
      quote: item.quote,
      evidenceLabel: title + " policy",
    });
  }
  for (const finding of requestFindings) {
    const source = evidenceById.get(finding.evidenceId);
    if (source)
      findingsRows.push({
        source,
        kind: "Observed",
        title: finding.destination + " · " + visitLabels[finding.scenario],
        detail: finding.text,
        evidenceLabel: "Request field evidence",
      });
  }
  const analyticsSource = analytics && evidenceById.get(analytics.evidenceId);
  if (
    analyticsSource &&
    !findingsRows.some((row) => row.source.id === analyticsSource.id)
  )
    findingsRows.push({
      source: analyticsSource,
      kind: "Policy",
      title: "Site analytics",
      icon: "chart",
      quote: analytics.quote,
      detail: analytics.text,
      evidenceLabel: "Self-hosted analytics policy",
    });
  for (const provider of providerDisclosures) {
    const source = evidenceById.get(provider.evidenceId);
    if (source)
      findingsRows.push({
        source,
        kind: "Provider policy",
        title: provider.section,
        provider: provider.providerHost.replace(/^www\./, ""),
        evidenceLabel:
          provider.excerpt?.match(/^(.{2,52}?)\s+[–—]\s/u)?.[1] ??
          provider.section +
            " · " +
            (providerDisclosures.indexOf(provider) + 1),
        quote: provider.excerpt,
        referringEvidenceId: provider.referringEvidenceId,
      });
  }
  const privacyProfileAdvice = minimizeData && (
    <p className="text-sm text-muted">
      For your privacy profile, skip optional fields and use guest access if
      offered.
    </p>
  );
  const documentChangeDetails = changes && (
    <div>
      <h3 className="text-base font-semibold">
        Document changes since the previous report
      </h3>
      {changes.length ? (
        <ul>
          {changes.map((item) => (
            <li key={item.evidenceId}>
              <a
                className={linkVariants().base()}
                href={
                  hasUsableReport ? "#evidence-" + item.evidenceId : item.url
                }
                rel="noreferrer"
              >
                {item.kind} · {new URL(item.url).pathname}
              </a>
              {item.passage && (
                <dl className="my-4 grid gap-3 sm:grid-cols-2 [&_dt]:font-semibold">
                  <Card className="gap-1 p-3">
                    <dt>Before</dt>
                    <dd>{item.passage.before || "No text at this position"}</dd>
                  </Card>
                  <Card className="gap-1 p-3">
                    <dt>After</dt>
                    <dd>{item.passage.after || "No text at this position"}</dd>
                  </Card>
                </dl>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>No changes found among documents retrieved in this scan.</p>
      )}
      <p className="text-sm text-muted">
        Document changes alone do not establish a change in site behavior.
      </p>
    </div>
  );
  const scanAction = archived ? (
    <a
      className={linkVariants().base({ className: "whitespace-nowrap" })}
      href={"/report/" + host}
    >
      <span className="sm:hidden">Latest report</span>
      <span className="max-sm:hidden">
        Open the latest report to request a scan
      </span>
    </a>
  ) : (
    <RequestScan
      domain={host}
      active={scanActive}
      available={scanAvailable}
      label={
        policyOnly
          ? "Run browser scan"
          : current === "failed"
            ? "Retry scan"
            : !report
              ? "Request a scan"
              : "Rescan"
      }
      prominent={!hasUsableReport}
      compact={hasUsableReport}
      cost={scanCost}
    />
  );

  // The report at a glance: tiles and charts before any text.
  const overview = (
    <ReportOverview
      companies={companies}
      score={score ?? undefined}
      benchmark={benchmark}
      choiceNote={consentDifference?.text}
      visits={browserVisits.flatMap((visit) =>
        visit.scenario === "default" ||
        visit.scenario === "rejected" ||
        visit.scenario === "accepted"
          ? [
              {
                scenario: visit.scenario,
                outside: visit.outside,
                cookies: visit.cookies,
              },
            ]
          : [],
      )}
      headline={
        headlineVisit && {
          cookies: headlineVisit.cookies,
          outside: headlineVisit.outside,
        }
      }
    />
  );
  // The written findings, kept but folded away below the visuals.
  // The summary in words opens the report, above the tiles.
  const summaryCard = summaryClaims.length > 0 && (
    <Card
      role="region"
      className="report-plain-summary mb-6 min-w-0 gap-3 border border-border p-5 data-[ai=true]:border-accent/25 data-[ai=true]:shadow-sm sm:p-6 [&>p]:text-[.93rem] [&>p]:leading-relaxed sm:[&>p]:text-base"
      data-ai={hasCitedAnalysis || undefined}
      aria-labelledby="review-summary-title"
    >
      {summaryHeading}
      <SummaryText claims={summaryClaims} />
    </Card>
  );
  // Shown open: the findings are the report, not a footnote.
  const inWords = findingsRows.length > 0 && (
    <ReportObservations rows={findingsRows} />
  );
  return (
    <ReportCitations evidence={report?.evidence} visits={browserVisits}>
      <a
        className="report-return mb-4 inline-flex items-center gap-1 text-sm text-muted"
        href="/#recent-reports"
      >
        <ReportIcon name="back" />
        Recent reports
      </a>
      <div className="report-domain-header mb-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 sm:gap-x-4">
        <Avatar
          size="sm"
          className="domain-avatar size-9 shrink-0 self-center rounded-none bg-transparent sm:size-12"
          aria-hidden="true"
        >
          {/* The globe holds the space until the site's icon has loaded,
              and stays if it never does. */}
          <Avatar.Image
            src={siteFavicon}
            alt=""
            className="size-full rounded-none object-contain"
          />
          <Avatar.Fallback className="bg-transparent text-muted">
            <ReportIcon name="globe" />
          </Avatar.Fallback>
        </Avatar>
        <div className="contents sm:block">
          <h1 className="col-start-2 row-start-1 min-w-0 self-center text-xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
            {host}
          </h1>
          {report?.siteCategory && (
            <Link
              href={insightsHref(["category:" + report.siteCategory.category])}
              aria-label={`${siteCategories[report.siteCategory.category]}: see how these sites compare`}
              className="col-span-full w-fit no-underline sm:mt-1"
            >
              <Chip size="sm" variant="soft">
                <Chip.Label>
                  {siteCategories[report.siteCategory.category]}
                </Chip.Label>
              </Chip>
            </Link>
          )}
          {score?.score != null && (
            <p className="report-decision col-span-full text-sm text-foreground sm:my-1">
              {score.practiceAssessment || score.inventoryAssessment
                ? score.verdict
                : verdict}
            </p>
          )}

          {hasUsableReport && score?.score === null && (
            <p className="report-decision col-span-full text-sm text-foreground sm:my-1">
              {score.verdict}
            </p>
          )}
          {scanActive && (
            <Alert
              role="status"
              status={
                current === "queued" && scansPaused ? "warning" : "default"
              }
              className="col-span-full sm:mt-2"
            >
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>
                  {score?.score != null
                    ? "Showing the last completed rating. "
                    : hasUsableReport && "Showing the previous report. "}
                  {current === "queued" && scansPaused
                    ? "A new scan is queued, but scanning is paused right now. It keeps its place in line and starts when scanning resumes."
                    : current === "queued"
                      ? queuePosition === 1
                        ? "A new scan is next in line."
                        : queuePosition
                          ? `A new scan is queued: number ${queuePosition} in line.`
                          : "A new scan is queued."
                      : "A scan is running."}
                </Alert.Description>
                {boost && current === "queued" && (queuePosition ?? 0) > 1 && (
                  <div className="mt-2">
                    <BoostScan {...boost} />
                  </div>
                )}
              </Alert.Content>
            </Alert>
          )}
          {hasUsableReport && current === "failed" && (
            <Alert
              status="warning"
              role="status"
              className="col-span-full sm:mt-2"
            >
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Description>
                  {blocked
                    ? `${host} blocked the latest scan with a bot check. Showing the previous report.`
                    : "The latest scan failed. Showing the previous report."}
                </Alert.Description>
              </Alert.Content>
            </Alert>
          )}
        </div>
        {hasUsableReport && score && (
          <section
            className="report-rating-summary col-span-full row-start-2 grid gap-2.5 rounded-2xl bg-[color-mix(in_oklab,var(--rating,var(--muted))_12%,var(--surface))] px-4 py-3 sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:w-60 sm:self-start"
            data-rating={grade.toLowerCase()}
            aria-label="Privacy rating"
          >
            {score.score !== null ? (
              <>
                <div className="flex items-end justify-between gap-3">
                  <p className="report-score-number flex items-baseline gap-0.5 text-[var(--rating,var(--muted))] tabular-nums">
                    <strong className="text-4xl leading-none font-semibold tracking-tighter sm:text-5xl">
                      {score.score}
                    </strong>
                    <span className="text-xs text-muted">/100</span>
                  </p>
                  <span className="report-rating-band pb-1 text-base font-semibold text-[var(--rating,var(--muted))]">
                    {grade}
                  </span>
                </div>
                <Meter
                  aria-label="DataDeal privacy score"
                  size="sm"
                  minValue={0}
                  maxValue={100}
                  value={score.score}
                  valueLabel={`${score.score} out of 100, ${grade}`}
                  className="[--meter-fill:var(--rating,var(--muted))]"
                >
                  <Meter.Track>
                    <Meter.Fill />
                  </Meter.Track>
                </Meter>
                {signals && (
                  <ReportSignalIcons
                    signals={signals}
                    className="report-signals"
                  />
                )}
              </>
            ) : (
              <div className="grid gap-0.5">
                <span className="text-xs text-muted">Accept-all rating</span>
                <h2 className="text-xl font-semibold">Unrated</h2>
              </div>
            )}
          </section>
        )}
      </div>
      {report && (
        <div className="report-scan-meta mb-5 flex flex-wrap items-center justify-between gap-x-2 border-y border-separator py-1.5 text-sm text-muted max-sm:[&_.button]:px-2">
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
            {policyOnly && !policyReviewedAt ? (
              <span>Policy reviewed</span>
            ) : (
              <time
                className="whitespace-nowrap"
                dateTime={policyOnly ? policyReviewedAt : report.completedAt}
              >
                <span className="max-sm:sr-only">
                  {policyOnly
                    ? "Policy reviewed"
                    : archived
                      ? "Selected scan"
                      : "Scanned"}{" "}
                </span>
                <LocalDate
                  value={policyOnly ? policyReviewedAt! : report.completedAt}
                />
              </time>
            )}
            {report.collectedBy === "visitor_browser" && (
              <span className="whitespace-nowrap max-sm:sr-only">
                · in a visitor&apos;s browser
              </span>
            )}
          </span>
          <div className="ms-auto flex shrink-0 items-center gap-0.5">
            {hasUsableReport && (archived || scanAvailable) && scanAction}
            {!archived && saved !== undefined && (
              <SaveSite domain={host} saved={saved} />
            )}
            {!archived && hasUsableReport && keepUpdated && (
              <WatchButton host={host} saved={saved} {...keepUpdated} />
            )}
            {!archived && <ReportCompare host={host} />}
            {hasUsableReport && pdfDownload}
            {!archived && hasUsableReport && reportProblem}
          </div>
        </div>
      )}
      {blocked && browserScan && (
        <div className="mb-6">
          <BrowserScan host={host} {...browserScan} />
        </div>
      )}
      {scanActive && currentState && (
        <ScanProgress state={currentState} stages={activeStages} />
      )}
      {!report || !score || !hasUsableReport ? (
        <>
          <EmptyState
            size="lg"
            role="region"
            aria-labelledby="report-availability-title"
          >
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {scanActive ? (
                  <Spinner size="sm" aria-label="Scan processing" />
                ) : (
                  <ReportIcon name="globe" />
                )}
              </EmptyState.Media>
              <EmptyState.Title id="report-availability-title" aria-level={2}>
                {scanActive
                  ? "Scan in progress"
                  : current === "failed"
                    ? "Scan failed"
                    : report
                      ? "Privacy rating unavailable"
                      : "No report available"}
              </EmptyState.Title>
              <EmptyState.Description>
                {current === "queued" && scansPaused
                  ? "Scanning is paused right now. Your scan keeps its place in line and starts when scanning resumes."
                  : current === "queued"
                    ? queuePosition === 1
                      ? "You’re next in line. Your scan starts in a moment."
                      : queuePosition
                        ? `You’re number ${queuePosition} in line. Each scan takes a few minutes.`
                        : "Your scan is in line and will start shortly."
                    : scanActive
                      ? "DataDeal is gathering public privacy evidence."
                      : current === "failed"
                        ? blocked
                          ? `${host} blocks automated visits, so DataDeal couldn’t scan it. The site showed a bot check instead of its homepage.`
                          : "The latest scan couldn’t retrieve enough public material."
                        : report
                          ? "DataDeal couldn’t verify enough about how this site handles personal data."
                          : "Run a scan to see how this website handles your data."}
              </EmptyState.Description>
              {boost && current === "queued" && (queuePosition ?? 0) > 1 && (
                <div className="mt-3 flex justify-center">
                  <BoostScan {...boost} />
                </div>
              )}
            </EmptyState.Header>
            <EmptyState.Content hidden={scanActive}>
              {scanAction}
            </EmptyState.Content>
          </EmptyState>
          {contentPages && contentPages.pages.length > 0 && (
            <>
              <ReportContentPages
                sample={contentPages}
                homepage={measuredDefaultVisit}
                homepageAccepted={homepageAcceptedVisit}
                homepageRejected={homepageRejectedVisit}
              />
              {sourceSection}
            </>
          )}
          {changes && changes.length > 0 && (
            <>
              {privacyProfileAdvice}
              <Section id="history" title="Scan history">
                <HistoryComparison comparison={comparison} />
                {documentChangeDetails}
              </Section>
            </>
          )}
        </>
      ) : policyOnly ? (
        <>
          {analysisOverview}
          {privacyProfileAdvice}
          <ReportObservations rows={findingsRows} />
          {browserFindingsSection}
          {findings.some(critical) && (
            <Section title="Critical privacy findings">
              <ul className="space-y-3 [&_li]:grid [&_li]:gap-1 [&_li]:border-b [&_li]:border-separator [&_li]:py-2">
                {findings.filter(critical).map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{item.explanation}</span>
                    <SourceLinks item={item} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {contentPages && (
            <ReportContentPages
              sample={contentPages}
              homepage={measuredDefaultVisit}
              homepageAccepted={homepageAcceptedVisit}
              homepageRejected={homepageRejectedVisit}
            />
          )}
          {sourceSection}
          {documentChangeDetails && (
            <Section id="history" title="Scan history">
              <HistoryComparison comparison={comparison} />
              {documentChangeDetails}
            </Section>
          )}
        </>
      ) : (
        <>
          <div className="grid min-w-0 gap-11 *:my-0! *:min-w-0">
            {summaryCard}
            {/* Below the score and summary, never above them. */}
            <ReportAdvertisement
              slot={adSlots?.banner}
              samplePath={sampleAdUnit}
            />
            {overview}
            {(["left", "right"] as const).map((side) => (
              <ReportAdvertisement
                key={side}
                slot={adSlots?.rail}
                samplePath={sampleAdUnit}
                format="rail"
                side={side}
              />
            ))}
            {privacyProfileAdvice}
            {browserFindingsSection}
            {inWords}
            {ratingComparison}
            {adPreview && (
              <aside
                className="my-5 rounded-lg bg-surface p-4"
                aria-label="Advertisement placement preview"
              >
                <small>Advertisement</small>
              </aside>
            )}
            {!advanced && (
              <>
                {findings.some(critical) && (
                  <Section title="Critical privacy findings">
                    <ul>
                      {findings.filter(critical).map((item, index) => (
                        <li key={index}>
                          <strong>{item.title}</strong>
                          <p>{item.explanation}</p>
                          <SourceLinks item={item} />
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
                {/* Otherwise it sits under the score calculation. */}
                {!ratingComparison && coverageDetails}
                {sourceSection}
                {(advancedAvailable || previousRewardedScan) && (
                  <Section title="Advanced report">
                    {previousRewardedScan && (
                      <Alert status="accent">
                        <Alert.Indicator />
                        <Alert.Content>
                          <Alert.Title>
                            You unlocked an earlier scan of this site
                          </Alert.Title>
                          <Alert.Description>
                            Its advanced report stays open for you.
                          </Alert.Description>
                          <a
                            href={`/report/${host}?scan=${previousRewardedScan}`}
                            className={buttonVariants({
                              size: "sm",
                              variant: "primary",
                              className: "mt-2 no-underline sm:hidden",
                            })}
                          >
                            Open earlier report
                          </a>
                        </Alert.Content>
                        <a
                          href={`/report/${host}?scan=${previousRewardedScan}`}
                          className={buttonVariants({
                            size: "sm",
                            variant: "primary",
                            className:
                              "hidden shrink-0 no-underline sm:inline-flex",
                          })}
                        >
                          Open earlier report
                        </a>
                      </Alert>
                    )}
                    {advancedAvailable && (
                      <AdvancedPreview
                        features={proFeatures}
                        graph={
                          <Flow
                            host="Example site"
                            illustrative
                            recipients={[
                              "First-party host",
                              "Booking service",
                              "Analytics service",
                            ].map((label) => ({
                              label,
                              explanation: "Sample service",
                              evidenceIds: [],
                              declared: true,
                            }))}
                          />
                        }
                        reward={
                          rewardTest ? (
                            <RewardedAdTest {...rewardTest} />
                          ) : undefined
                        }
                      />
                    )}
                  </Section>
                )}
              </>
            )}
          </div>
          {advanced && (
            <>
              <ChapterHeading
                title="Advanced report"
                description="How the site tracks you in detail, with every visit we recorded."
              />
              <div className="grid min-w-0 gap-11 *:my-0! *:min-w-0">
                <Section title="Where your data flows">
                  <Flow
                    key={report.id}
                    host={host}
                    favicon={siteFavicon}
                    recipients={flowDestinations}
                  />
                </Section>
                <CookieBanner report={report} />
                <FingerprintingFindings report={report} />
                {(policyTopics.length > 0 ||
                  (report.policyClaims?.length ?? 0) > 0) && (
                  <PolicyTopics
                    passages={policyTopics}
                    claims={
                      report.policyClaims?.map((claim) => ({
                        topic: claimTopic[claim.category],
                        text: claim.text,
                        confidence: claim.confidence,
                        quote: claim.quote,
                      })) ?? []
                    }
                  />
                )}
                {contentPages && (
                  <ReportContentPages
                    sample={contentPages}
                    homepage={measuredDefaultVisit}
                    homepageAccepted={homepageAcceptedVisit}
                    homepageRejected={homepageRejectedVisit}
                  />
                )}
                {!score.practiceAssessment && !score.inventoryAssessment && (
                  <Section title="Detailed findings">
                    {findings.length ? (
                      <Accordion
                        allowsMultipleExpanded
                        defaultExpandedKeys={disclosureIds}
                        className="privacy-findings"
                      >
                        {findings.map((item, index) => (
                          <Accordion.Item key={index} id={"finding-" + index}>
                            <Accordion.Heading>
                              <Accordion.Trigger className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 text-start">
                                <span>{item.title}</span>
                                <Severity severity={item.severity} />
                                <Accordion.Indicator />
                              </Accordion.Trigger>
                            </Accordion.Heading>
                            <Accordion.Panel>
                              <Accordion.Body>
                                <p>{item.explanation}</p>
                                <p className="text-sm text-muted">
                                  {item.confidence} confidence
                                </p>
                                <SourceLinks item={item} />
                              </Accordion.Body>
                            </Accordion.Panel>
                          </Accordion.Item>
                        ))}
                      </Accordion>
                    ) : (
                      <p>No scored findings are available for this scan.</p>
                    )}
                  </Section>
                )}
                {history.length === 0 ? (
                  <Section id="history" title="Scan history">
                    {scanCount > 1 ? (
                      <Alert status="accent">
                        <Alert.Indicator />
                        <Alert.Content>
                          <Alert.Title>
                            {host} has been scanned{" "}
                            {scanCount >= 20 ? "20+" : scanCount} times
                          </Alert.Title>
                          <Alert.Description>
                            Pro shows every scan, how the score changed over
                            time and what changed between scans.
                          </Alert.Description>
                          <a
                            href={proPlansPath}
                            className={buttonVariants({
                              size: "sm",
                              className: "mt-2 justify-self-start no-underline",
                            })}
                          >
                            See Pro
                          </a>
                        </Alert.Content>
                      </Alert>
                    ) : (
                      <p className="text-sm text-muted">
                        This is the first scan of {host}. Later scans will show
                        here.
                      </p>
                    )}
                  </Section>
                ) : (
                  <Section id="history" title="Scan history">
                    <ScoreHistoryChart
                      data={history
                        .slice()
                        .reverse()
                        .map(({ id, date, rating }) => ({
                          id,
                          date,
                          score:
                            rating && sameScoringRules(rating, score)
                              ? rating.score
                              : null,
                        }))}
                    />
                    {score.score !== null &&
                      history.some(
                        ({ rating }) =>
                          rating &&
                          rating.score !== null &&
                          !sameScoringRules(rating, score),
                      ) && (
                        <p>
                          Some scans used different scoring rules. A change in
                          score across versions may reflect a change in
                          methodology.
                        </p>
                      )}
                    {archived && (
                      <p>
                        <a
                          className={linkVariants().base()}
                          href={"/report/" + host}
                        >
                          View latest scan
                        </a>
                      </p>
                    )}
                    <HistoryComparison comparison={comparison} />
                    {documentChangeDetails}
                    {history.length ? (
                      <Timeline
                        axis="center"
                        placement="end"
                        density="compact"
                        size="md"
                        itemAlign="center"
                      >
                        {history.map((item, index) => {
                          const prior = history
                            .slice(index + 1)
                            .find(({ rating }) => rating !== undefined)?.rating;
                          const delta =
                            item.rating?.score != null &&
                            prior?.score != null &&
                            sameScoringRules(item.rating, prior)
                              ? item.rating.score - prior.score
                              : null;
                          const newest =
                            history.findIndex((h) => h.rating) === index;
                          const current = item.id === report.id;
                          const locked =
                            !current &&
                            Boolean(item.rating) &&
                            item.unlocked === false &&
                            Boolean(historyUnlock);
                          const row =
                            "flex min-h-7 w-full min-w-0 items-center gap-3 rounded-lg px-2 py-0.5 text-start transition-colors";
                          const body = (
                            <>
                              <time
                                dateTime={item.date}
                                className="whitespace-nowrap tabular-nums"
                              >
                                <LocalDate
                                  value={item.date}
                                  options={{
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }}
                                />
                              </time>
                              {item.state !== "completed" && (
                                <span className="text-muted">
                                  {jobStateLabel(item.state)}
                                </span>
                              )}
                              {item.rating && (
                                <HistoryScore
                                  score={item.rating.score}
                                  grade={item.rating.grade}
                                />
                              )}
                              <span className="ms-auto inline-flex shrink-0 items-center text-muted [&_svg]:size-4">
                                {current ? (
                                  <>
                                    <span
                                      className="text-accent sm:hidden"
                                      aria-label="Viewing"
                                    >
                                      <ReportIcon name="eye" />
                                    </span>
                                    <Chip
                                      size="sm"
                                      variant="soft"
                                      color="accent"
                                      className="max-sm:hidden"
                                    >
                                      <Chip.Label>Viewing</Chip.Label>
                                    </Chip>
                                  </>
                                ) : !locked && item.rating ? (
                                  <ReportIcon name="forward" />
                                ) : null}
                              </span>
                            </>
                          );
                          return (
                            <Timeline.Item
                              key={item.id}
                              status={
                                current
                                  ? "current"
                                  : locked
                                    ? "muted"
                                    : "default"
                              }
                              align="center"
                              className="grid-cols-[3.75rem_auto_minmax(0,1fr)]"
                            >
                              {/* The change, left of the line. */}
                              <Timeline.Content
                                side="start"
                                className="items-end"
                              >
                                {item.rating?.score != null && (
                                  <TrendChip
                                    size="sm"
                                    trend={
                                      delta === null || delta === 0
                                        ? "neutral"
                                        : delta > 0
                                          ? "up"
                                          : "down"
                                    }
                                    aria-label={
                                      delta === null
                                        ? "No earlier score to compare"
                                        : delta === 0
                                          ? "Score unchanged"
                                          : `Score ${delta > 0 ? "up" : "down"} ${Math.abs(delta)} points`
                                    }
                                    className="tabular-nums"
                                  >
                                    {delta === null
                                      ? "–"
                                      : delta === 0
                                        ? "±0"
                                        : (delta > 0 ? "+" : "−") +
                                          Math.abs(delta)}
                                  </TrendChip>
                                )}
                              </Timeline.Content>
                              <Timeline.Marker
                                aria-label={locked ? "Locked scan" : undefined}
                                aria-hidden={locked ? undefined : true}
                                className="[&_svg]:size-3.5"
                              >
                                {locked && <ReportIcon name="lock" />}
                              </Timeline.Marker>
                              {/* The scan: opens its report, or offers to unlock it. */}
                              <Timeline.Content
                                side="end"
                                className="w-full justify-self-stretch"
                              >
                                {current || !item.rating ? (
                                  <div className={row}>{body}</div>
                                ) : locked && historyUnlock ? (
                                  <PastScanUnlock
                                    host={host}
                                    scanId={item.id}
                                    date={item.date.slice(0, 10)}
                                    signedIn={historyUnlock.signedIn}
                                    balance={historyUnlock.balance}
                                    latest={newest}
                                    cost={
                                      newest
                                        ? historyUnlock.latestCost
                                        : historyUnlock.pastCost
                                    }
                                    className={
                                      row +
                                      " cursor-pointer hover:bg-default/60"
                                    }
                                  >
                                    {body}
                                  </PastScanUnlock>
                                ) : (
                                  <a
                                    href={"?scan=" + item.id}
                                    className={row + " hover:bg-default/60"}
                                  >
                                    {body}
                                  </a>
                                )}
                              </Timeline.Content>
                            </Timeline.Item>
                          );
                        })}
                      </Timeline>
                    ) : (
                      <Timeline density="compact" size="sm">
                        <Timeline.Item status="current">
                          <Timeline.Rail>
                            <Timeline.Marker aria-hidden="true" />
                          </Timeline.Rail>
                          <Timeline.Content className="block">
                            <time dateTime={report.completedAt}>
                              {report.completedAt.slice(0, 10)}
                            </time>{" "}
                            · Scan completed
                            {score.score !== null && (
                              <>
                                {" "}
                                <HistoryScore
                                  score={score.score}
                                  grade={score.grade}
                                />
                              </>
                            )}
                          </Timeline.Content>
                        </Timeline.Item>
                      </Timeline>
                    )}
                  </Section>
                )}
              </div>
              <ChapterHeading
                title="Evidence"
                description="What the scanner recorded. Every number above links here."
              />
              <div className="grid min-w-0 gap-11 *:my-0! *:min-w-0">
                {coverageDetails}
                {policyDocuments.length > 0 && (
                  <PublicSources
                    title="Privacy documents"
                    evidence={policyDocuments}
                    privacyDocumentIds={privacyDocumentIds}
                  />
                )}
                <Section title="Recorded evidence">
                  <EvidenceSection sources={technicalSources} />
                </Section>
              </div>
            </>
          )}
        </>
      )}
    </ReportCitations>
  );
}
