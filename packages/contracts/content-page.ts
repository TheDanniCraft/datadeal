import type { Evidence, ScanReport } from "./index";

/**
 * Whether an address belongs to the scanned site: the domain itself or a host
 * below it (open.spotify.com for spotify.com). Sign-in and consent hosts are
 * not the site's own page, so they never stand in for it.
 */
export function isReportOrigin(origin: string, domain: string) {
  if (origin === "https://" + domain) return true;
  const url = URL.parse(origin);
  const site = "." + domain.replace(/^www\./, "");
  return (
    url?.protocol === "https:" &&
    !url.port &&
    ("." + url.hostname).endsWith(site) &&
    !/^(?:accounts?|auth|consent|id|login|signin|sso)\./.test(url.hostname)
  );
}

export function acceptAllHomepage(report?: ScanReport) {
  if (!report || report.consentCoverage?.accepted !== "measured") return;
  const visits = report.evidence.filter(
    (row) =>
      row.scanId === report.id &&
      row.kind === "observed_technical" &&
      row.consentScenario === "accepted" &&
      row.observation?.type === "browser_consent_counts",
  );
  const source = visits[0];
  if (visits.length !== 1 || !source) return;
  const visit = source.observation;
  const url = source.url && URL.parse(source.url);
  if (
    visit?.type !== "browser_consent_counts" ||
    !url ||
    !isReportOrigin(url.origin, report.domain) ||
    !visit.finalPageKnown ||
    !visit.afterChoice?.acceptedAll ||
    !visit.requests ||
    visit.afterChoice.requests > visit.requests
  )
    return;
  return { source, visit };
}

export function* measuredContentVisits(report?: ScanReport) {
  if (!report?.pageSample) return;
  for (const index of report.pageSample.pages.keys()) {
    for (const scenario of ["default", "rejected", "accepted"] as const) {
      const run = measuredContentPage(report, index, scenario);
      if (run) yield run;
    }
  }
}

export function measuredContentPage(
  report: ScanReport,
  index: number,
  scenario: NonNullable<Evidence["consentScenario"]>,
) {
  const page = report.pageSample?.pages[index];
  if (page?.coverage[scenario] !== "measured") return;
  const selected = new URL(page.url);
  if (!isReportOrigin(selected.origin, report.domain)) return;
  const source = report.evidence.find(
    (item) =>
      item.id === `browser-page-${index + 1}-${scenario}` &&
      item.scanId === report.id &&
      item.kind === "observed_technical" &&
      item.consentScenario === scenario,
  );
  const visit = source?.observation;
  if (
    !source?.url ||
    visit?.type !== "browser_content_page" ||
    visit.requests === 0 ||
    visit.finalPageKnown === false
  )
    return;
  const landed = new URL(source.url);
  if (landed.origin !== selected.origin) return;
  return { source, visit, landed };
}
