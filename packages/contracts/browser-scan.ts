import { z } from "zod";
import {
  browserRequestFields,
  browserVisit,
  consentCoverage,
  siteDomain,
  type ConsentCoverage,
} from "./index";

/**
 * Typical consent-manager and tracker scripts. Before measuring, work mode
 * opens DataDeal's check page in its scan window, which preloads these
 * without running them, and confirms each one loads. An ad blocker, tracking
 * protection or a DNS filter stops some, and would hide the same scripts on
 * the sites being measured.
 */
export const scanWindowCheckScripts = [
  "https://cdn.cookielaw.org/scripttemplates/otSDKStub.js",
  "https://consent.cookiebot.com/uc.js",
  "https://app.usercentrics.eu/browser-ui/latest/loader.js",
  "https://www.googletagmanager.com/gtm.js?id=GTM-DATADEAL",
  "https://www.google-analytics.com/analytics.js",
  "https://securepubads.g.doubleclick.net/tag/js/gpt.js",
] as const;

/** One measured visit, in the same shape the Playwright worker records. */
export const browserScanVisit = z.object({
  scenario: z.enum(["default", "rejected", "accepted"]),
  visitedUrl: z.url().max(2000),
  observation: browserVisit.extend({
    type: z.literal("browser_consent_counts"),
  }),
  network: z.array(browserRequestFields).max(24),
});
export type BrowserScanVisit = z.infer<typeof browserScanVisit>;

/** A page captured as rendered in the private window (homepage, policies). */
export const capturedPage = z.object({
  url: z.url().max(2000),
  html: z.string().min(1).max(1_500_000),
});

/**
 * What the extension uploads after scanning a site in a private window.
 * Raw cookie and storage values never leave the browser: only masked names
 * and value descriptions, as in the worker's evidence.
 */
export const browserScanUpload = z.object({
  domain: siteDomain,
  homepageUrl: z.url().max(2000),
  collector: z.object({
    browser: z.enum(["chrome", "firefox", "edge", "other"]),
    version: z.string().max(40),
    extension: z.string().max(20),
  }),
  coverage: consentCoverage,
  visits: z.array(browserScanVisit).min(1).max(3),
  pages: z.array(capturedPage).min(1).max(4),
  /**
   * Requests an ad blocker or the browser's tracking protection stopped. The
   * extension never sends a visit that had any, since the page it saw was
   * missing trackers or its consent manager, and anything else is refused.
   * Missing on uploads from extensions before 0.1.3.
   */
  blockedRequests: z.literal(0).optional(),
});
export type BrowserScanUpload = z.infer<typeof browserScanUpload>;

type Scenario = BrowserScanVisit["scenario"];

/**
 * The facts two collectors are compared on: consent outcomes, and the outside
 * domains of each visit. `scenarios` is missing on facts stored before
 * per-visit lists were kept.
 */
export type BrowserScanFacts = {
  coverage: ConsentCoverage;
  domains: string[];
  scenarios?: Partial<Record<Scenario, string[]>>;
};

function factsFrom(
  coverage: ConsentCoverage,
  visits: Iterable<{ scenario: Scenario; domains: readonly string[] }>,
): BrowserScanFacts {
  const all = new Set<string>();
  const scenarios: Partial<Record<Scenario, Set<string>>> = {};
  for (const visit of visits) {
    const set = (scenarios[visit.scenario] ??= new Set());
    for (const host of visit.domains) {
      all.add(host);
      set.add(host);
    }
  }
  return {
    coverage,
    domains: [...all].sort(),
    scenarios: Object.fromEntries(
      Object.entries(scenarios).map(([key, set]) => [key, [...set].sort()]),
    ),
  };
}

/** The facts of a browser upload (work mode or a browser scan). */
export function browserScanFacts(upload: BrowserScanUpload): BrowserScanFacts {
  return factsFrom(
    upload.coverage,
    upload.visits.map((visit) => ({
      scenario: visit.scenario,
      domains: visit.observation.externalDomains,
    })),
  );
}

/**
 * The same facts from a worker report, for checking a volunteer's result
 * against the worker's own browser visits. Null when the worker measured no
 * visit, so there is nothing to compare with.
 */
export function reportBrowserFacts(report: {
  consentCoverage?: ConsentCoverage;
  evidence: readonly { observation?: unknown; consentScenario?: unknown }[];
}): BrowserScanFacts | null {
  const coverage = report.consentCoverage;
  if (!coverage || Object.values(coverage).every((v) => v === "untested"))
    return null;
  const visits: { scenario: Scenario; domains: string[] }[] = [];
  for (const item of report.evidence) {
    const observation = item.observation as
      { type?: string; externalDomains?: unknown } | undefined;
    if (
      observation?.type !== "browser_consent_counts" ||
      !Array.isArray(observation.externalDomains)
    )
      continue;
    const scenario = item.consentScenario;
    visits.push({
      scenario:
        scenario === "rejected" || scenario === "accepted"
          ? scenario
          : "default",
      domains: observation.externalDomains.filter(
        (host): host is string => typeof host === "string",
      ),
    });
  }
  return factsFrom(coverage, visits);
}

/**
 * Whether two measurements of the same page's outside domains plausibly come
 * from real visits. Ad auctions and lazy loading change which domains show up
 * from one load to the next, and older collectors kept only the first 20, so
 * this asks that at least half of the shorter list appears in the longer one,
 * not that the lists are the same. An empty list matches only a list of at
 * most two (a late-loading script, say).
 */
export function domainListsAgree(a: readonly string[], b: readonly string[]) {
  const left = new Set(a);
  const shared = b.filter((host) => left.has(host)).length;
  const shorter = Math.min(a.length, b.length);
  if (shorter === 0) return Math.max(a.length, b.length) <= 2;
  return shared / shorter >= 0.5;
}

/**
 * Two measurements agree when the outside domains of every visit both
 * measured mostly overlap. With `matchCoverage` (two volunteers confirming a
 * report for publication) the consent outcomes must also be the same. A
 * check against the worker leaves that out: a real browser in another country
 * and language often sees a different banner than the server, which says
 * nothing about whether the visit was honest.
 */
export function browserScansAgree(
  a: BrowserScanFacts,
  b: BrowserScanFacts,
  { matchCoverage = true }: { matchCoverage?: boolean } = {},
) {
  if (
    matchCoverage &&
    (a.coverage.default !== b.coverage.default ||
      a.coverage.rejected !== b.coverage.rejected ||
      a.coverage.accepted !== b.coverage.accepted)
  )
    return false;
  const common = (["default", "rejected", "accepted"] as const).filter(
    (scenario) =>
      a.coverage[scenario] === "measured" &&
      b.coverage[scenario] === "measured" &&
      a.scenarios?.[scenario] &&
      b.scenarios?.[scenario],
  );
  if (!common.length) return domainListsAgree(a.domains, b.domains);
  return common.every((scenario) =>
    domainListsAgree(a.scenarios![scenario]!, b.scenarios![scenario]!),
  );
}
