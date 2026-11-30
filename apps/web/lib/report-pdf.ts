import {
  fingerprintTechniqueLabel,
  fingerprintVendorLabel,
  fingerprintingObserved,
  type ScanReport,
} from "@datadeal/contracts";
import {
  bannerChecks,
  combineCosts,
  evaluate,
  evaluateHeadline,
  verifiedAcceptAllRating,
  verifiedRejectRating,
  type BannerCheck,
} from "@datadeal/scoring";
import { companyFindings, type CompanyFinding } from "./company-findings";
import {
  fingerprintingHeadline,
  fingerprintingVisits,
  type FingerprintingVisit,
} from "./fingerprinting";
import { practiceTakeaways } from "./practice-takeaways";
import { isPolicyDocument } from "./report-documents";
import { visitorSummary } from "./visitor-summary";

type Score = ReturnType<typeof evaluate>;
type Evidence = ScanReport["evidence"][number];
type Scenario = "default" | "rejected" | "accepted";

const scenarioNames: Record<Scenario, string> = {
  default: "Before a choice",
  rejected: "After rejecting",
  accepted: "After accepting",
};

const minus = (points: number) => (points ? "−" + points : "0");
const signed = (points: number) =>
  (points > 0 ? "+" : points < 0 ? "−" : "") + Math.abs(points);

/**
 * The arithmetic behind a v2 score, as the report page shows it: start at
 * 100, subtract the largest cost and the rest, then the coverage pull and the
 * cookie banner.
 */
export function scoreSteps(score: Score) {
  const assessment = score.inventoryAssessment;
  if (!assessment) return [];
  const costs = assessment.costs;
  const exact = assessment.breakdown;
  const combined = combineCosts(costs.map(({ cost }) => cost));
  const worst = Math.round(exact?.worst ?? costs[0]?.cost ?? 0);
  const raw = Math.round(exact?.raw ?? Math.max(0, 100 - combined));
  const rest = Math.max(0, 100 - worst - raw);
  const otherItems = exact?.otherItems ?? Math.max(0, costs.length - 1);
  const banner = exact?.banner ?? 0;
  const pull = (score.score ?? raw) - raw - banner;
  const steps: { label: string; value: string; hint?: string }[] = [
    { label: "Start", value: "100" },
    {
      label: costs[0]
        ? "Largest cost · " + (costs[0].vendor ?? costs[0].label)
        : "Largest cost",
      value: minus(worst),
    },
    {
      label: `Everything else · ${otherItems} ${otherItems === 1 ? "item" : "items"}`,
      value: minus(rest),
      hint: "Grows slowly with the number of items, at most 30 points.",
    },
  ];
  if (pull)
    steps.push({
      label: "Parts we couldn't test",
      value: signed(pull),
      hint: "When part of a site couldn't be tested, the score moves toward 50.",
    });
  if (banner)
    steps.push({
      label: "Cookie banner",
      value: signed(banner),
      hint: "How fair the cookie banner is, checked against EU guidance.",
    });
  return steps;
}

function visitCounts(report: ScanReport) {
  return (["default", "rejected", "accepted"] as const).flatMap((scenario) => {
    const source = report.evidence.find(
      (row) =>
        row.scanId === report.id &&
        row.consentScenario === scenario &&
        row.observation?.type === "browser_consent_counts",
    );
    const observation = source?.observation;
    if (
      observation?.type !== "browser_consent_counts" ||
      observation.finalPageKnown === false ||
      (report.consentCoverage &&
        report.consentCoverage[scenario] !== "measured")
    )
      return [];
    return [
      {
        scenario: scenarioNames[scenario],
        requests: observation.requests,
        cookies: observation.cookies,
        storage:
          (observation.storage?.localEntries ?? 0) +
          (observation.storage?.sessionEntries ?? 0),
        outside: observation.externalDomains.length,
      },
    ];
  });
}

const evidenceKind: Record<Evidence["kind"], string> = {
  observed_technical: "Observed",
  declared_first_party: "Site policy",
  declared_processor: "Provider policy",
  inferred_infrastructure: "Infrastructure",
  third_party_reference: "Third-party reference",
  unknown: "Other",
};

/** A policy document's own title, else its kind. */
function policyTitle(row: Evidence) {
  const block = row.documentLayout?.find(
    (item) => item.kind === "title" || item.kind === "heading",
  );
  if (block) return row.excerpt.slice(block.start, block.end).trim();
  if (row.observation?.type === "provider_policy")
    return row.observation.providerHost + " privacy policy";
  return row.documentKind === "cookies"
    ? "Cookie policy"
    : row.documentKind === "terms"
      ? "Terms of use"
      : "Privacy policy";
}

const excerptLimit = 600;
const clip = (text: string, limit = excerptLimit) =>
  text.length > limit ? text.slice(0, limit - 1).trimEnd() + "…" : text;

function evidenceTitle(row: Evidence) {
  const scenario = row.consentScenario
    ? " · " + scenarioNames[row.consentScenario].toLowerCase()
    : "";
  switch (row.observation?.type) {
    case "browser_consent_counts":
      return "Homepage visit" + scenario;
    case "browser_fingerprinting":
      return "Fingerprinting probe" + scenario;
    case "browser_content_page":
      return "Sampled page" + scenario;
    case "hosting":
      return "Hosting";
    case "dns_cname":
      return "DNS record";
    case "html_resource_hosts":
      return "Resources in the page source";
    case "response_cookie_attributes":
      return "Cookie attributes";
    default:
      return isPolicyDocument(row)
        ? clip(policyTitle(row), 120)
        : evidenceKind[row.kind] + scenario;
  }
}

/** One line per company, its largest cost first, as the page lists them. */
function biggestCosts(score: Score) {
  const top = new Map<
    string,
    NonNullable<Score["inventoryAssessment"]>["costs"][number]
  >();
  for (const row of score.inventoryAssessment?.costs ?? []) {
    const key = row.vendor ?? row.label;
    if (!top.has(key)) top.set(key, row);
  }
  return [...top.entries()].slice(0, 5).map(([name, row]) => ({
    name,
    cost: Math.round(row.cost),
    beforeChoice: row.consentPenalty,
    outsideEu: Boolean(row.outsideEu),
    reason: row.reason,
  }));
}

/**
 * Fingerprinting across the measured visits: one row per technique or
 * vendor with its count in each visit, and each calling script once.
 */
function fingerprintingTable(visits: FingerprintingVisit[]) {
  const scenarios = visits.map((visit) => visit.scenario);
  const techniques = new Map<
    string,
    {
      name: string;
      beforeChoice: boolean;
      calls: Partial<Record<Scenario, number>>;
    }
  >();
  const vendors = new Map<
    string,
    {
      name: string;
      domain: string;
      beforeChoice: boolean;
      requests: Partial<Record<Scenario, number>>;
    }
  >();
  const scripts = new Set<string>();
  for (const visit of visits) {
    for (const row of visit.techniques) {
      const entry = techniques.get(row.technique) ?? {
        name: fingerprintTechniqueLabel[row.technique],
        beforeChoice: false,
        calls: {},
      };
      entry.calls[visit.scenario] = row.calls;
      entry.beforeChoice ||= row.firstSeen === "before_choice";
      techniques.set(row.technique, entry);
      for (const script of row.scripts) scripts.add(script);
    }
    for (const row of visit.vendors) {
      const key = row.vendor + " " + row.domain;
      const entry = vendors.get(key) ?? {
        name: fingerprintVendorLabel[row.vendor],
        domain: row.domain,
        beforeChoice: false,
        requests: {},
      };
      entry.requests[visit.scenario] = row.requests;
      entry.beforeChoice ||= row.firstSeen === "before_choice";
      vendors.set(key, entry);
    }
  }
  return {
    scenarios: scenarios.map((scenario) => ({
      key: scenario,
      name: scenarioNames[scenario],
    })),
    techniques: [...techniques.values()],
    vendors: [...vendors.values()],
    scripts: [...scripts],
  };
}

export type ReportPdfData = ReturnType<typeof reportPdfData>;

/** Everything the printable report shows, computed from the full report. */
export function reportPdfData(report: ScanReport) {
  const headline = evaluateHeadline(report);
  const score = headline.rating;
  const ratings = {
    default: evaluate(report),
    accepted: verifiedAcceptAllRating(report),
    rejected: verifiedRejectRating(report),
  };
  const hostingEvidence = report.evidence.find(
    (row) => row.scanId === report.id && row.observation?.type === "hosting",
  );
  const companies: CompanyFinding[] =
    headline.scenario === "accepted" && score.inventoryAssessment
      ? companyFindings(
          report.storageInventory,
          score.inventoryAssessment.costs,
          report.domain,
          report.domain,
          hostingEvidence?.observation?.type === "hosting"
            ? {
                evidenceId: hostingEvidence.id,
                host: hostingEvidence.observation.host,
                cdn: hostingEvidence.observation.cdn,
              }
            : undefined,
        )
      : [];
  const practices = companies.length
    ? []
    : practiceTakeaways(report, headline.scenario, ratings, true).map(
        (row) => ({ summary: row.summary, significance: row.significance }),
      );
  const fingerprinting = fingerprintingVisits(report.evidence, report.id);
  const checks: BannerCheck[] = bannerChecks(report) ?? [];
  // Every check line once; the banner's own points are in the breakdown.
  const evidence = report.evidence.map((row) => ({
    id: row.id,
    title: evidenceTitle(row),
    kind: evidenceKind[row.kind],
    url: row.url,
    retrievedAt: row.retrievedAt,
    excerpt: clip(row.excerpt),
    policy: isPolicyDocument(row),
  }));
  return {
    domain: report.domain,
    scanId: report.id,
    completedAt: report.completedAt,
    partial: report.partial,
    collectedBy: report.collectedBy,
    score: {
      score: score.score,
      grade: score.grade,
      verdict: score.verdict,
      confidence: score.confidence,
      basis:
        headline.scenario === "accepted"
          ? "Rated as a visitor who clicks “Accept all”"
          : "Rated as a visitor who makes no cookie choice",
      coverage: score.inventoryAssessment?.coverage,
      steps: scoreSteps(score),
      costs: biggestCosts(score),
      adjustments: score.adjustments
        .filter((row) => row.adjustment !== 0)
        .map((row) => ({ title: row.title, adjustment: row.adjustment })),
    },
    summary: visitorSummary(report).claims.map((claim) => claim.text),
    visits: visitCounts(report),
    companies,
    practices,
    findings: report.findings.map((row) => ({
      title: row.title,
      explanation: row.explanation,
      severity: row.severity,
      confidence: row.confidence,
    })),
    banner: report.consentBanner && {
      heading: report.consentBanner.heading,
      checks: checks.map((row) => ({
        status: row.status,
        text: row.text,
        points: row.points,
        items: row.items ?? [],
      })),
    },
    fingerprinting: {
      headline: fingerprintingHeadline(fingerprinting),
      measured: fingerprinting.length > 0,
      ...fingerprintingTable(fingerprinting.filter(fingerprintingObserved)),
    },
    evidence: [
      ...evidence.filter((row) => !row.policy),
      ...evidence.filter((row) => row.policy),
    ],
  };
}
