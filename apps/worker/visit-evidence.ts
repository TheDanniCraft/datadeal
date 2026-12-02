import {
  fingerprintTechniqueLabel,
  fingerprintVendorLabel,
  fingerprintingObserved,
  scenarioLabel,
  type BrowserFingerprinting,
  type ScanReport,
} from "@datadeal/contracts";
import type { BrowserScanVisit } from "@datadeal/contracts/browser-scan";
import { consentSettleMs } from "@datadeal/collector/consent";

/** A measured visit, from the worker's browser or a visitor's extension. */
export type MeasuredVisit = BrowserScanVisit["observation"] & {
  scenario: BrowserScanVisit["scenario"];
  visitedUrl: string;
  network: BrowserScanVisit["network"];
};

/** Adds the evidence and findings for measured homepage visits. */
export function recordVisits(
  report: ScanReport,
  observations: readonly MeasuredVisit[],
  homepage: URL,
  scanId: string,
) {
  const job = { id: scanId };
  for (const {
    scenario,
    visitedUrl,
    requests,
    cookies,
    storage,
    storageSummary,
    freshContext,
    capture,
    externalDomains,
    responseDomains,
    domainLimitReached,
    domainActivity,
    network,
    requestInspection,
    afterChoice,
    fingerprinting,
  } of observations) {
    const evidenceId = `browser-consent-${scenario}`;
    const choiceObserved = afterChoice && scenario !== "default";
    report.evidence.push({
      id: evidenceId,
      kind: "observed_technical",
      consentScenario: scenario,
      url: visitedUrl,
      excerpt:
        `This visit attempted ${requests} HTTP requests. The browser observed for ${consentSettleMs / 1000} seconds after ${choiceObserved ? "the consent choice" : "the page loaded"} and submitted no forms. The browser context held ${cookies} cookies at the end of the observation window.` +
        (storage
          ? ` The top-level origin held ${storage.localEntries} local storage and ${storage.sessionEntries} session storage entries.`
          : "") +
        (choiceObserved
          ? ` The visible ${scenario === "rejected" ? "reject" : "accept"} control disappeared after the browser clicked it.`
          : ""),
      observation: {
        type: "browser_consent_counts",
        freshContext,
        capture,
        requestInspection,
        finalPageKnown: true,
        requests,
        cookies,
        storage,
        storageSummary,
        externalDomains,
        responseDomains,
        domainLimitReached,
        domainActivity,
        afterChoice,
      },
      retrievedAt: new Date().toISOString(),
      scanId: job.id,
    });
    for (const [index, observation] of network.entries()) {
      const matchedEmail = observation.fieldCategories.includes(
        "email_address_value",
      );
      const fields = observation.fieldCategories
        .filter(
          (field) =>
            !matchedEmail || (field !== "email" && field !== "email_value"),
        )
        .map((field) =>
          field === "email_address_value"
            ? "an email-shaped value in an email field"
            : field === "email_value"
              ? "an email-shaped value"
              : field.replaceAll("_", " ") + " field",
        );
      report.evidence.push({
        id: `browser-network-${scenario}-${index + 1}`,
        kind: "observed_technical",
        consentScenario: scenario,
        url: homepage.origin,
        excerpt:
          `The browser attempted ${observation.attempts} ${observation.method} request(s) to ${observation.targetDomain} containing ${fields.join(", ")}. It observed ${observation.responses} HTTP response(s).` +
          (observation.signature === "permutive_event"
            ? " The request format matches Permutive’s Events API."
            : observation.signature === "plausible_event"
              ? " The request format matches the Plausible Events API."
              : ""),
        retrievedAt: new Date().toISOString(),
        scanId: job.id,
        observation,
      });
    }
    if (fingerprinting?.instrumented)
      report.evidence.push({
        id: `browser-fingerprinting-${scenario}`,
        kind: "observed_technical",
        consentScenario: scenario,
        url: visitedUrl,
        excerpt: fingerprintingExcerpt(fingerprinting, scenario !== "default"),
        observation: { type: "browser_fingerprinting", ...fingerprinting },
        retrievedAt: new Date().toISOString(),
        scanId: job.id,
      });
    if (scenario === "rejected" && choiceObserved) {
      report.findings = report.findings.filter(
        (item) => item.rule !== "optional_control",
      );
      report.findings.push({
        rule: "optional_control",
        title: "Browser interaction with a reject control observed",
        explanation:
          "The browser clicked the visible reject control and the control disappeared. The scan did not establish whether all optional processing stopped.",
        confidence: "moderate",
        severity: "informational",
        evidenceIds: [evidenceId],
      });
    }
  }
  recordFingerprintingFinding(report);
}

const list = (items: string[]) =>
  items.length < 2
    ? (items[0] ?? "")
    : items.slice(0, -1).join(", ") + " and " + items.at(-1);

/** Plain words for one visit's fingerprinting evidence. */
export function fingerprintingExcerpt(
  value: BrowserFingerprinting,
  choiceMade: boolean,
) {
  if (!fingerprintingObserved(value))
    return "The browser watched the APIs commonly used for fingerprinting during this visit and saw no typical fingerprinting pattern or fingerprinting service.";
  const sentences = value.techniques.map(
    ({ technique, firstSeen, calls, scripts, unattributed }) =>
      `${fingerprintTechniqueLabel[technique]} (${calls} call${calls === 1 ? "" : "s"}) ran ${
        !choiceMade || firstSeen === "before_choice"
          ? "before any cookie choice"
          : "after the cookie choice"
      }` +
      (scripts.length
        ? `, from ${list(scripts)}${unattributed ? " and code without a script address" : ""}.`
        : ", from code without a script address."),
  );
  for (const { vendor, domain, firstSeen, requests } of value.vendors)
    sentences.push(
      `The page made ${requests} request${requests === 1 ? "" : "s"} to ${domain}, used by ${fingerprintVendorLabel[vendor]}, ${
        !choiceMade || firstSeen === "before_choice"
          ? "before any cookie choice"
          : "after the cookie choice"
      }.`,
    );
  return sentences.join(" ");
}

/** One finding for fingerprinting seen in any homepage visit. */
export function recordFingerprintingFinding(report: ScanReport) {
  const visits = report.evidence.filter(
    (item) =>
      item.scanId === report.id &&
      item.observation?.type === "browser_fingerprinting" &&
      fingerprintingObserved(item.observation),
  );
  report.findings = report.findings.filter(
    (item) => item.rule !== "browser_fingerprinting",
  );
  if (!visits.length) return;
  const techniques = new Set<string>();
  const vendors = new Set<string>();
  const scenarios: string[] = [];
  for (const item of visits) {
    if (item.observation?.type !== "browser_fingerprinting") continue;
    for (const row of item.observation.techniques)
      techniques.add(fingerprintTechniqueLabel[row.technique]);
    for (const row of item.observation.vendors)
      vendors.add(fingerprintVendorLabel[row.vendor]);
    if (item.consentScenario)
      scenarios.push(scenarioLabel[item.consentScenario].toLowerCase());
  }
  report.findings.push({
    rule: "browser_fingerprinting",
    title: "Browser fingerprinting observed",
    explanation: [
      techniques.size && `The page used ${list([...techniques])}.`,
      vendors.size &&
        `It contacted ${list([...vendors])}, a device-recognition or bot-detection service.`,
      `Observed ${list(scenarios)}.`,
      "Fingerprinting can recognize a browser without cookies, so a cookie choice does not stop it.",
    ]
      .filter(Boolean)
      .join(" "),
    confidence: "moderate",
    severity: "caution",
    evidenceIds: visits.map(({ id }) => id),
  });
}
