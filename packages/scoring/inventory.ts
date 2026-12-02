import { bannerAdjustment } from "./banner";
import {
  fingerprintTechniqueLabel,
  fingerprintVendorLabel,
  fingerprintingObserved,
  isEuropean,
  storageInspectionCapped,
} from "@datadeal/contracts";
import { selfHostedPlausible } from "@datadeal/contracts/hosting-disclosure";
import type { PublishedScoring, ScanReport } from "@datadeal/contracts";
import type {
  InventoryClassification,
  InventoryPhase,
  RecipientItem,
  StorageInventory,
  StorageItem,
} from "@datadeal/contracts/storage-inventory";
import { gradeForScore, methodologyVersion } from "./grades";

export const inventoryRulesRevision = "contextual-practices-12";
type Scenario = "default" | "rejected" | "accepted";

/** Costs from docs/scoring-v2.md. The analyst classifies; these numbers decide. */
export const inventoryCosts = {
  proportionate: 0,
  contractAnalytics: 3,
  unknownIdentifier: 4,
  advertisingStorage: 5,
  independentRecipient: 8,
  analyticsId: 10,
  advertisingId: 15,
  linkedAdvertising: 25,
  contactAdvertising: 35,
} as const;
export const consentPenalty = 1.5;
/** A recipient company based outside the EU/EEA, Switzerland or the UK. */
export const outsideEuFactor = 1.25;
/** Hosting or a CDN outside Europe: needed to run the site, so a small cost. */
export const outsideEuHosting = 4;
/** The EU requires a privacy policy; a site without one cannot be read. */
export const missingPolicyCost = 15;
/**
 * Fingerprinting recognizes a browser like a persistent ID, but the visitor
 * cannot delete it, so it costs at least as much as an analytics visitor ID.
 */
export const fingerprintingCost = inventoryCosts.analyticsId;
const proportionatePurposes = new Set([
  "essential",
  "security",
  "consent",
  "preferences",
  "support",
]);
const advertisingPurposes = new Set([
  "advertising",
  "social",
  "personalization",
]);
const scenarioPhases: Record<Scenario, InventoryPhase[]> = {
  default: ["before_choice"],
  rejected: ["before_choice", "after_reject"],
  accepted: ["before_choice", "after_reject", "after_accept", "on_use"],
};
/** Breadth: a bounded, logarithmic penalty for everything after the worst. */
export const breadth = { perDoubling: 6, cap: 30, unit: 10 } as const;
/** How much of the distance from 50 the coverage of a scan supports. */
export const coverageWeights = {
  acceptUntested: 0.85,
  rejectUntested: 0.93,
  homepageOnly: 0.9,
  oneSampledPage: 0.94,
  severalSampledPages: 0.97,
  featuresUntested: 0.97,
  captureLimited: 0.95,
  unknownShare: 0.3,
} as const;

type Cost = {
  itemId: string;
  label: string;
  vendor: string | null;
  cost: number;
  // Cost before the consent penalty; decides which practice it was.
  baseCost: number;
  consentPenalty: boolean;
  outsideEu?: boolean;
  kind?: "item" | "hosting" | "policy" | "fingerprinting";
  reason: string;
  evidenceIds: string[];
  unknown: boolean;
};

function storageCost(item: StorageItem, c?: InventoryClassification) {
  const persistentId =
    item.lifetime === "persistent" && item.value.identifierLike;
  const purpose = c?.purpose ?? "unknown";
  if (proportionatePurposes.has(purpose)) return inventoryCosts.proportionate;
  if (purpose === "analytics")
    return persistentId
      ? inventoryCosts.analyticsId
      : inventoryCosts.contractAnalytics;
  if (advertisingPurposes.has(purpose))
    return persistentId
      ? inventoryCosts.advertisingId
      : inventoryCosts.advertisingStorage;
  return persistentId ? inventoryCosts.unknownIdentifier : 0;
}

const declaredOnly = (item: RecipientItem) =>
  item.phases.length === 1 && item.phases[0] === "on_use";

function recipientCost(item: RecipientItem, c?: InventoryClassification) {
  if (declaredOnly(item)) {
    // Named in the policy for a feature the visitor chooses to use; the
    // passive visit could not observe what it receives.
    const observed = observedRecipientCost(item, c);
    return observed === 0 ? 1 : observed / 2;
  }
  return observedRecipientCost(item, c);
}

function observedRecipientCost(
  item: RecipientItem,
  c?: InventoryClassification,
) {
  const purpose = c?.purpose ?? "unknown";
  const controller = c?.controller ?? "unknown";
  const tracking =
    advertisingPurposes.has(purpose) || controller === "independent";
  if (tracking && item.fields.includes("email"))
    return inventoryCosts.contactAdvertising;
  if (
    advertisingPurposes.has(purpose) &&
    (item.linkedIdentifier ||
      item.fields.includes("identifier") ||
      item.fields.includes("advertising_id"))
  )
    return inventoryCosts.linkedAdvertising;
  if (proportionatePurposes.has(purpose) && controller !== "independent")
    return inventoryCosts.proportionate;
  if (purpose === "analytics" && controller !== "independent")
    return inventoryCosts.contractAnalytics;
  if (tracking || purpose === "analytics")
    return inventoryCosts.independentRecipient;
  return purpose === "unknown" && controller === "unknown"
    ? inventoryCosts.unknownIdentifier
    : 0;
}

const proxyLabels = {
  plausible: "Plausible",
  permutive: "Permutive",
  meta: "Meta",
} as const;

const storageLabel = (item: StorageItem) =>
  `${item.mechanism === "cookie" ? "Cookie" : item.mechanism === "local_storage" ? "Local storage" : "Session storage"} ${item.name}${item.site ? " (" + item.site + ")" : ""}`;

/**
 * The worst practice counts in full. Everything else adds a logarithmic,
 * capped penalty: more trackers are worse, each extra one matters less,
 * and count alone cannot push a site to zero.
 */
export function combineCosts(costs: readonly number[]) {
  const [worst = 0, ...rest] = [...costs].sort((a, b) => b - a);
  const others = rest.reduce((sum, cost) => sum + cost, 0);
  return (
    worst +
    Math.min(
      breadth.cap,
      breadth.perDoubling * Math.log2(1 + others / breadth.unit),
    )
  );
}

type CoverageInput = Pick<
  ScanReport,
  "consentCoverage" | "pageSample" | "evidence" | "id"
>;

/**
 * Why a scan saw more than DataDeal records, or undefined. Limits sit far
 * above what real sites load, so a scan past one is not judged on the part
 * that fit: it gets the worst score. Visits from older collectors, whose
 * limits were low enough for ordinary sites to reach, carry no flag and are
 * never counted here.
 */
export function scanOverflow(
  report: Partial<Pick<ScanReport, "evidence" | "id">>,
  inventory?: Pick<StorageInventory, "truncated">,
): string | undefined {
  if (inventory?.truncated)
    return "it stores or sends data to more places than we can list";
  for (const e of report.evidence ?? []) {
    if (e.scanId !== report.id) continue;
    const visit = e.observation;
    if (
      visit?.type !== "browser_consent_counts" &&
      visit?.type !== "browser_content_page"
    )
      continue;
    if (visit.domainLimitReached === undefined) continue;
    if (visit.domainLimitReached)
      return "it contacted more outside domains than we can list";
    if (visit.requestInspection?.overflow)
      return "it sent more requests than we can inspect";
    if (
      storageInspectionCapped(visit.storageSummary?.end) ||
      storageInspectionCapped(visit.storageSummary?.beforeChoice)
    )
      return "it set more cookies or storage entries than we can inspect";
  }
  return undefined;
}

/**
 * Share of the distance from the midpoint (50) that the evidence supports.
 * A scan that saw less cannot claim a perfect or a hopeless result.
 */
export function scanCoverage(
  report: Partial<CoverageInput>,
  inventory: StorageInventory,
  unknownShare: number,
  acceptUntested = false,
  scenario: Scenario = "accepted",
) {
  const w = coverageWeights;
  const reasons: string[] = [];
  let c = 1;
  if (acceptUntested) {
    c *= w.acceptUntested;
    reasons.push(
      "the Accept all option couldn't be tested, so this rates the visit before any choice",
    );
  }
  // Pay or accept has no free reject option to test: nothing is missing.
  if (
    report.consentCoverage?.rejected !== "measured" &&
    report.consentCoverage?.rejected !== "subscription_required"
  ) {
    c *= w.rejectUntested;
    reasons.push("the reject option couldn't be tested");
  }
  // Pages measured in the scenario being rated: a rating of the visit before
  // any choice counts the pages measured before a choice.
  const sampled =
    report.pageSample?.pages.filter((p) => p.coverage[scenario] === "measured")
      .length ?? 0;
  c *=
    sampled === 0
      ? w.homepageOnly
      : sampled === 1
        ? w.oneSampledPage
        : w.severalSampledPages;
  const pages =
    sampled === 0
      ? "We tested the homepage only."
      : `We tested the homepage and ${sampled} other ${sampled === 1 ? "page" : "pages"}.`;
  if (inventory.recipients.some(declaredOnly)) {
    c *= w.featuresUntested;
    reasons.push("features named in the policy weren't tried");
  }
  const limited = (report.evidence ?? []).some(
    (e) =>
      e.scanId === report.id &&
      (e.observation?.type === "browser_consent_counts" ||
        e.observation?.type === "browser_content_page") &&
      e.observation.requestInspection?.limitReached,
  );
  if (limited) {
    c *= w.captureLimited;
    reasons.push("some traffic was too large to inspect fully");
  }
  c *= 1 - w.unknownShare * unknownShare;
  return { coverage: c, reasons, pages };
}

type HostingInput = Pick<ScanReport, "evidence" | "id" | "findings">;

export function inventoryCostsFor(
  inventory: StorageInventory,
  scenario: Scenario,
  report?: Partial<HostingInput>,
): Cost[] {
  const phases = scenarioPhases[scenario];
  const byId = new Map(inventory.classifications.map((c) => [c.itemId, c]));
  // One company, one answer: the classifier judges items one by one, so a
  // vendor takes the majority of its items' jurisdictions.
  const votes = new Map<string, { eu: number; non_eu: number }>();
  for (const c of inventory.classifications) {
    if (!c.vendor || !c.jurisdiction || c.jurisdiction === "unknown") continue;
    const key = c.vendor.toLowerCase();
    const vote = votes.get(key) ?? { eu: 0, non_eu: 0 };
    vote[c.jurisdiction]++;
    votes.set(key, vote);
  }
  const jurisdictionOf = (c?: InventoryClassification) => {
    const vote = c?.vendor && votes.get(c.vendor.toLowerCase());
    if (vote && vote.eu !== vote.non_eu)
      return vote.non_eu > vote.eu ? "non_eu" : "eu";
    return c?.jurisdiction;
  };
  const costs: Cost[] = [];
  const add = (
    item: StorageItem | RecipientItem,
    label: string,
    base: number,
  ) => {
    const c = byId.get(item.id);
    if (!item.phases.some((phase) => phases.includes(phase))) return;
    const withoutConsent =
      base > 0 &&
      item.phases.some((p) => p === "before_choice" || p === "after_reject");
    const outsideEu = base > 0 && jurisdictionOf(c) === "non_eu";
    costs.push({
      itemId: item.id,
      label,
      vendor: c?.vendor ?? null,
      cost:
        base *
        (withoutConsent ? consentPenalty : 1) *
        (outsideEu ? outsideEuFactor : 1),
      baseCost: base,
      consentPenalty: withoutConsent,
      ...(outsideEu && { outsideEu }),
      kind: "item",
      reason: c?.reason ?? "Not classified.",
      evidenceIds: [
        ...new Set([
          ...item.evidenceIds,
          ...(c?.citation ? [c.citation.evidenceId] : []),
        ]),
      ].slice(0, 8),
      unknown: !c || c.purpose === "unknown",
    });
  };
  for (const item of inventory.storage)
    add(item, storageLabel(item), storageCost(item, byId.get(item.id)));
  // The policy says the site runs Plausible itself: events stay with the site.
  const ownPlausible = report?.evidence?.some(
    (e) =>
      e.scanId === report.id &&
      e.observation?.type === "policy_section" &&
      !!selfHostedPlausible(e.excerpt),
  );
  for (const item of inventory.recipients)
    add(
      item,
      item.via?.vendor === "plausible" && ownPlausible
        ? `Self-hosted Plausible analytics on ${item.domain}`
        : item.via
          ? `${proxyLabels[item.via.vendor]} event forwarded via ${item.domain}`
          : declaredOnly(item)
            ? `When you use a feature: ${item.domain} (named in the privacy policy)`
            : "Data sent to " + item.domain,
      recipientCost(item, byId.get(item.id)),
    );
  const hosting = report?.evidence?.find(
    (e) => e.scanId === report.id && e.observation?.type === "hosting",
  );
  if (hosting?.observation?.type === "hosting") {
    const { host, cdn } = hosting.observation;
    for (const [role, provider] of [
      ["Hosting", host],
      ["CDN", cdn],
    ] as const) {
      if (!provider?.country || isEuropean(provider.country)) continue;
      costs.push({
        itemId: "hosting-" + role.toLowerCase(),
        label: `${role}: ${provider.name} (${provider.country})`,
        vendor: provider.name,
        cost: outsideEuHosting,
        baseCost: outsideEuHosting,
        consentPenalty: false,
        outsideEu: true,
        kind: "hosting",
        reason:
          role === "CDN"
            ? `Every visit passes through ${provider.name}, a company based outside the EU.`
            : `The site's servers run on ${provider.name}'s network, a company based outside the EU.`,
        evidenceIds: [hosting.id],
        unknown: false,
      });
    }
  }
  const fingerprinting = fingerprintingCostFor(report, scenario);
  if (fingerprinting) costs.push(fingerprinting);
  if (
    report?.findings &&
    !report.findings.some(({ rule }) => rule === "policy_available") &&
    report.evidence?.some(
      (e) => e.scanId === report.id && e.id === "policy-not-found",
    )
  )
    costs.push({
      itemId: "policy-missing",
      label: "No privacy policy found",
      vendor: null,
      cost: missingPolicyCost,
      baseCost: missingPolicyCost,
      consentPenalty: false,
      kind: "policy",
      reason:
        "We couldn't find a privacy policy, which EU law requires. Nothing explains what the site does with your data.",
      evidenceIds: ["policy-not-found"],
      unknown: false,
    });
  return costs.sort((a, b) => b.cost - a.cost);
}

/** Fingerprinting the scan observed within this scenario, as one cost. */
function fingerprintingCostFor(
  report: Partial<HostingInput> | undefined,
  scenario: Scenario,
): Cost | undefined {
  const phases = scenarioPhases[scenario];
  const techniques = new Set<string>();
  const vendors = new Set<string>();
  const evidenceIds: string[] = [];
  let withoutConsent = false;
  for (const source of report?.evidence ?? []) {
    const visit = source.observation;
    if (
      source.scanId !== report?.id ||
      visit?.type !== "browser_fingerprinting" ||
      !source.consentScenario ||
      !fingerprintingObserved(visit)
    )
      continue;
    const choice = source.consentScenario;
    // When each row first ran, as a phase of the visitor's journey.
    const phaseOf = (firstSeen: "before_choice" | "after_choice") =>
      choice === "default" || firstSeen === "before_choice"
        ? "before_choice"
        : choice === "rejected"
          ? "after_reject"
          : "after_accept";
    let counted = false;
    for (const row of [...visit.techniques, ...visit.vendors]) {
      const phase = phaseOf(row.firstSeen);
      if (!phases.includes(phase)) continue;
      counted = true;
      if (phase === "before_choice" || phase === "after_reject")
        withoutConsent = true;
      if ("technique" in row)
        techniques.add(fingerprintTechniqueLabel[row.technique].toLowerCase());
      else vendors.add(fingerprintVendorLabel[row.vendor]);
    }
    if (counted) evidenceIds.push(source.id);
  }
  if (!evidenceIds.length) return;
  const list = [...techniques, ...vendors];
  return {
    itemId: "fingerprinting",
    label: "Browser fingerprinting",
    vendor: vendors.size === 1 ? [...vendors][0]! : null,
    cost: fingerprintingCost * (withoutConsent ? consentPenalty : 1),
    baseCost: fingerprintingCost,
    consentPenalty: withoutConsent,
    kind: "fingerprinting",
    reason: (
      "The site reads details of your device and browser that can recognize you without cookies, so deleting cookies does not stop it" +
      (list.length ? ": " + list.join(", ") : "")
    )
      .slice(0, 298)
      .concat("."),
    evidenceIds: evidenceIds.slice(0, 8),
    unknown: false,
  };
}

function verdictFor(all: Cost[]) {
  const missingPolicy = all.some(({ kind }) => kind === "policy");
  const items = all.filter(({ kind }) => !kind || kind === "item");
  let verdict = itemVerdict(items);
  if (all.some(({ kind }) => kind === "fingerprinting"))
    verdict = items.some(({ cost }) => cost > 0)
      ? verdict + " Also fingerprints your browser."
      : "Recognizes your browser by fingerprinting.";
  return missingPolicy ? verdict + " No privacy policy found." : verdict;
}

function itemVerdict(costs: Cost[]) {
  // Compare practices by their base cost: a 50% consent penalty must not
  // turn a linked ad ID (25 → 37.5) into the email case (35).
  const worst = Math.max(0, ...costs.map(({ baseCost }) => baseCost));
  // "Some before you agree" names the ID sharing itself: analytics that ran
  // before the choice does not make the ad IDs that came later pre-consent.
  const before = costs.some(
    (c) => c.consentPenalty && c.baseCost >= inventoryCosts.linkedAdvertising,
  );
  if (worst >= inventoryCosts.contactAdvertising)
    return "An email-shaped value reached an advertising company.";
  if (worst >= inventoryCosts.linkedAdvertising)
    return before
      ? "Shares browser IDs with advertising companies, some before you agree."
      : "Shares browser IDs with advertising companies once you accept.";
  if (worst >= inventoryCosts.advertisingId)
    return "Sets advertising or social media identifiers in your browser.";
  if (worst >= inventoryCosts.analyticsId)
    return "Measures visits with a persistent visitor ID.";
  if (worst > 0)
    return "Mostly functional, with some measurement or outside services.";
  return "Only what the site needs to work: no tracking found.";
}

/** Scoring v2 rating for one scenario, or undefined if not classified. */
export function inventoryRating(
  report: Pick<ScanReport, "storageInventory"> &
    Partial<Pick<ScanReport, "consentBanner">> &
    Partial<CoverageInput> &
    Partial<HostingInput>,
  scenario: Scenario,
  options: { acceptUntested?: boolean } = {},
): PublishedScoring | undefined {
  const inventory = report.storageInventory;
  if (!inventory) return undefined;
  const itemCount = inventory.storage.length + inventory.recipients.length;
  if (itemCount && !inventory.classifications.length) return undefined;
  const costs = inventoryCostsFor(inventory, scenario, report);
  const raw = Math.max(0, 100 - combineCosts(costs.map(({ cost }) => cost)));
  const unknown = costs.filter((c) => c.unknown).length;
  const classified = inventory.classifications.length;
  const { coverage, reasons, pages } = scanCoverage(
    report,
    inventory,
    costs.length ? unknown / costs.length : 0,
    options.acceptUntested,
    scenario,
  );
  // The cookie banner moves the score a little, after coverage
  // (docs/consent-banner-analysis.md).
  const banner = bannerAdjustment({
    consentBanner: report.consentBanner,
    storageInventory: inventory,
  });
  const overflow = scanOverflow(report, inventory);
  const score = overflow
    ? 0
    : Math.min(
        100,
        Math.max(0, Math.round(50 + (raw - 50) * coverage) + (banner ?? 0)),
      );
  const confidence =
    coverage >= 0.85 && classified >= itemCount * 0.9 ? "Moderate" : "Low";
  return {
    methodologyVersion,
    rulesRevision: inventoryRulesRevision,
    score,
    grade: gradeForScore(score),
    verdict: overflow
      ? "Loads more than we can measure, so we assume the worst."
      : verdictFor(costs),
    confidence,
    adjustments: [],
    inventoryAssessment: {
      coverage: [
        pages,
        overflow &&
          `Rated 0 because ${overflow}: we don't rate a site on the part we could see.`,
        reasons.length &&
          reasons.join(", and ").replace(/^./, (c) => c.toUpperCase()) + ".",
        unknown > 0 &&
          `${unknown} ${unknown === 1 ? "item" : "items"} couldn't be identified.`,
      ]
        .filter(Boolean)
        .join(" "),
      costs: costs
        .filter(({ cost }) => cost > 0)
        .slice(0, 48)
        .map(({ unknown: _u, baseCost: _b, ...c }) => ({
          ...c,
          cost: Math.round(c.cost * 10) / 10,
        })),
      classifiedItems: classified,
      unknownItems: unknown,
      breakdown: {
        worst: Math.round((costs[0]?.cost ?? 0) * 10) / 10,
        others:
          Math.round(
            (combineCosts(costs.map(({ cost }) => cost)) -
              (costs[0]?.cost ?? 0)) *
              10,
          ) / 10,
        otherItems: costs.filter(({ cost }) => cost > 0).length
          ? costs.filter(({ cost }) => cost > 0).length - 1
          : 0,
        raw: Math.round(raw * 10) / 10,
        ...(banner !== undefined && { banner }),
      },
    },
  };
}
