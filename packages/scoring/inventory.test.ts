import { describe, expect, test } from "vitest";
import type {
  InventoryClassification,
  RecipientItem,
  StorageInventory,
  StorageItem,
} from "@datadeal/contracts/storage-inventory";
import { buildStorageInventory } from "@datadeal/contracts/storage-inventory";
import { combineCosts, inventoryRating, scanCoverage } from "./inventory";

let n = 0;
const hex = () => (++n).toString(16).padStart(12, "0");
const id = { length: "long", shape: "other", identifierLike: true } as const;
const flag = { length: "short", shape: "flag", identifierLike: false } as const;
type Phase = StorageItem["phases"][number];

function storage(
  name: string,
  value: StorageItem["value"],
  phases: Phase[] = ["after_accept"],
): StorageItem {
  return {
    id: "st-" + hex(),
    mechanism: "cookie",
    name,
    site: "site.example",
    scope: "same_site",
    lifetime: "persistent",
    value,
    phases,
    evidenceIds: ["browser-consent-accepted"],
  };
}
function recipient(
  domain: string,
  extra: Partial<RecipientItem> = {},
): RecipientItem {
  return {
    id: "rc-" + hex(),
    domain,
    phases: ["after_accept"],
    fields: [],
    linkedIdentifier: false,
    answered: true,
    evidenceIds: ["browser-consent-accepted"],
    ...extra,
  };
}
const classify = (
  item: { id: string },
  purpose: InventoryClassification["purpose"],
  controller: InventoryClassification["controller"] = "first_party",
): InventoryClassification => ({
  itemId: item.id,
  purpose,
  controller,
  vendor: null,
  confidence: "high",
  reason: "Test classification.",
  basis: "known_convention",
});
function inventory(
  rows: [StorageItem | RecipientItem, InventoryClassification | null][],
): StorageInventory {
  return {
    version: 1,
    storage: rows.flatMap(([r]) => ("mechanism" in r ? [r] : [])),
    recipients: rows.flatMap(([r]) => ("domain" in r ? [r] : [])),
    truncated: false,
    classifications: rows.flatMap(([, c]) => (c ? [c] : [])),
    research: [],
  };
}
// A well-covered scan: all consent scenarios and two sampled pages.
const covered = {
  consentCoverage: {
    default: "measured",
    rejected: "measured",
    accepted: "measured",
  },
  pageSample: {
    discovered: 2,
    discoveryLimited: false,
    limit: 3,
    pages: [1, 2].map((i) => ({
      url: `https://site.example/p${i}`,
      source: "sitemap",
      coverage: {
        default: "measured",
        rejected: "measured",
        accepted: "measured",
      },
    })),
  },
} as const;
const rate = (
  inv: StorageInventory,
  scenario: "default" | "rejected" | "accepted" = "accepted",
  report: object = covered,
) =>
  inventoryRating(
    { ...(report as object), storageInventory: inv } as never,
    scenario,
  )!;

describe("calibration", () => {
  test("nothing found is excellent but not a perfect 100", () => {
    const consent = storage("c15t", flag, [
      "before_choice",
      "after_reject",
      "after_accept",
    ]);
    const chat = storage("cw_conversation", id);
    const r = rate(
      inventory([
        [consent, classify(consent, "consent")],
        [chat, classify(chat, "support", "processor")],
      ]),
    );
    expect(r).toMatchObject({
      score: 99,
      grade: "Excellent",
      rulesRevision: "contextual-practices-12",
    });
  });

  test("cloud analytics without an ID", () => {
    const plausible = recipient("plausible.io", { fields: ["page_url"] });
    expect(
      rate(
        inventory([[plausible, classify(plausible, "analytics", "processor")]]),
      ).score,
    ).toBe(96);
  });

  test("shop with _ga and a linked Meta pixel stays Mixed", () => {
    const ga = storage("_ga", id);
    const fbp = storage("_fbp", id);
    const meta = recipient("facebook.com", {
      fields: ["identifier"],
      linkedIdentifier: true,
    });
    const r = rate(
      inventory([
        [ga, classify(ga, "analytics", "independent")],
        [fbp, classify(fbp, "advertising", "independent")],
        [meta, classify(meta, "advertising", "independent")],
      ]),
    );
    expect(r).toMatchObject({ score: 64, grade: "Mixed" });
  });

  test("count alone cannot push a site to zero, but more trackers still score lower", () => {
    const partners = (n: number) =>
      inventory(
        Array.from({ length: n }, (_, i) => {
          const r = recipient(`ads${i}.example`, {
            fields: ["advertising_id"],
          });
          return [r, classify(r, "advertising", "independent")] as [
            RecipientItem,
            InventoryClassification,
          ];
        }),
      );
    const one = rate(partners(1)).score!;
    const thirty = rate(partners(30)).score!;
    const hundred = rate(partners(100)).score!;
    expect(one).toBe(74);
    expect(thirty).toBe(45);
    expect(thirty).toBeLessThan(one);
    expect(hundred).toBe(thirty); // breadth penalty is capped
    expect(combineCosts([25, ...Array(99).fill(25)])).toBe(55);
  });
});

describe("coverage", () => {
  const clean = () => {
    const consent = storage("c15t", flag);
    return inventory([[consent, classify(consent, "consent")]]);
  };
  test("less coverage pulls the score toward the middle", () => {
    expect(rate(clean()).score).toBe(99);
    const homepageOnly = {
      consentCoverage: {
        ...covered.consentCoverage,
        rejected: "control_unavailable",
      },
    };
    const r = rate(clean(), "accepted", homepageOnly);
    expect(r.score).toBe(92);
    expect(r.inventoryAssessment?.coverage).toMatch(
      /homepage only.*reject option couldn't be tested/,
    );
  });
  test("unknown items reduce coverage and confidence", () => {
    const rows: [StorageItem, InventoryClassification][] = Array.from(
      { length: 5 },
      (_, i) => {
        const s = storage("x" + i, id);
        return [s, classify(s, "unknown", "unknown")];
      },
    );
    const r = rate(inventory(rows));
    expect(r.score).toBe(76);
    expect(r.confidence).toBe("Low");
    expect(
      scanCoverage(covered as never, inventory(rows), 1).coverage,
    ).toBeCloseTo(0.679, 3);
  });
});

describe("rules", () => {
  test("tracking before the choice costs 50% more", () => {
    const fbp = storage("_fbp", id, ["before_choice", "after_accept"]);
    const r = rate(
      inventory([[fbp, classify(fbp, "advertising", "independent")]]),
    );
    expect(r.inventoryAssessment?.costs[0]).toMatchObject({
      cost: 22.5,
      consentPenalty: true,
    });
    expect(r.score).toBe(77);
  });

  test("a preference flag is free", () => {
    const theme = storage("theme", flag);
    expect(
      rate(inventory([[theme, classify(theme, "preferences")]])).score,
    ).toBe(99);
  });

  test("email to an advertiser is the worst case", () => {
    const pixel = recipient("ads.example", { fields: ["email", "identifier"] });
    expect(
      rate(inventory([[pixel, classify(pixel, "advertising", "independent")]]))
        .score,
    ).toBe(65);
  });

  test("a provider named in the policy for a feature costs a little and is labelled", () => {
    const morgen = recipient("morgen.so", {
      phases: ["on_use"],
      answered: false,
    });
    const inv = inventory([[morgen, classify(morgen, "support", "processor")]]);
    const r = rate(inv);
    expect(r.inventoryAssessment?.costs[0]).toMatchObject({ cost: 1 });
    expect(r.inventoryAssessment?.costs[0].label).toMatch(
      /^When you use a feature: morgen\.so/,
    );
    expect(r.inventoryAssessment?.coverage).toMatch(
      /features named in the policy weren't tried/i,
    );
    expect(r.score).toBe(96);
    // Not part of the before-choice visit.
    expect(rate(inv, "default").score).toBe(97);
  });

  test("a consent penalty does not change which practice the verdict names", () => {
    const permutive = recipient("permutive.app", {
      fields: ["identifier"],
      linkedIdentifier: true,
      phases: ["before_choice", "after_accept"],
    });
    const r = rate(
      inventory([
        [permutive, classify(permutive, "advertising", "independent")],
      ]),
    );
    expect(r.inventoryAssessment?.costs[0].cost).toBe(37.5);
    expect(r.verdict).toBe(
      "Shares browser IDs with advertising companies, some before you agree.",
    );
  });

  test("scenarios only include items present in their phases", () => {
    const fbp = storage("_fbp", id, ["after_accept"]);
    const inv = inventory([[fbp, classify(fbp, "advertising", "independent")]]);
    expect(rate(inv, "default").score).toBe(99);
    expect(rate(inv, "accepted").score).toBe(84);
  });

  test("an unclassified inventory falls back to the previous rules", () => {
    const fbp = storage("_fbp", id);
    expect(
      inventoryRating(
        { storageInventory: inventory([[fbp, null]]) },
        "accepted",
      ),
    ).toBeUndefined();
    expect(inventoryRating({}, "accepted")).toBeUndefined();
  });

  test("evidence ids are unique when the citation repeats an item source", () => {
    const morgen = recipient("morgen.so", {
      phases: ["on_use"],
      evidenceIds: ["document-1-section-4"],
    });
    const c = {
      ...classify(morgen, "support", "processor"),
      basis: "site_policy" as const,
      citation: {
        evidenceId: "document-1-section-4",
        quote: "We use Morgen for bookings.",
      },
    };
    const r = rate(inventory([[morgen, c]]));
    expect(r.inventoryAssessment?.costs[0].evidenceIds).toEqual([
      "document-1-section-4",
    ]);
  });
});

describe("jurisdiction, hosting and policy", () => {
  const scanId = "00000000-0000-4000-8000-000000000001";
  const withPolicy = {
    ...covered,
    id: scanId,
    findings: [{ rule: "policy_available" }],
    evidence: [],
  };
  const adId = () => {
    const ads = recipient("ads.example", { fields: ["identifier"] });
    return [ads, classify(ads, "advertising", "independent")] as const;
  };

  test("a recipient outside the EU costs 25% more", () => {
    const [ads, c] = adId();
    const eu = rate(
      inventory([[ads, { ...c, jurisdiction: "eu" }]]),
      "accepted",
      withPolicy,
    );
    const us = rate(
      inventory([[ads, { ...c, jurisdiction: "non_eu" }]]),
      "accepted",
      withPolicy,
    );
    expect(eu.inventoryAssessment?.costs[0].cost).toBe(25);
    expect(us.inventoryAssessment?.costs[0]).toMatchObject({
      cost: 31.3,
      outsideEu: true,
    });
    expect(us.score).toBeLessThan(eu.score!);
  });

  test("hosting outside the EU costs a little; EU hosting is free", () => {
    const hosted = (country: string) => ({
      ...withPolicy,
      evidence: [
        {
          id: "homepage-hosting",
          kind: "inferred_infrastructure",
          scanId,
          excerpt: "Hosting.",
          retrievedAt: new Date(0).toISOString(),
          observation: { type: "hosting", host: { name: "Host", country } },
        },
      ],
    });
    const costs = (country: string) =>
      rate(inventory([]), "accepted", hosted(country)).inventoryAssessment!
        .costs;
    expect(costs("DE")).toEqual([]);
    expect(costs("US")).toEqual([
      expect.objectContaining({
        itemId: "hosting-hosting",
        cost: 4,
        kind: "hosting",
      }),
    ]);
  });

  test("a missing privacy policy costs 15 and is named in the verdict", () => {
    const notFound = {
      id: "policy-not-found",
      kind: "unknown",
      scanId,
      excerpt: "No privacy policy was found.",
      retrievedAt: new Date(0).toISOString(),
    };
    const unread = rate(inventory([]), "accepted", {
      ...withPolicy,
      findings: [],
      evidence: [{ ...notFound, id: "coverage" }],
    });
    expect(unread.inventoryAssessment?.costs).toEqual([]);
    const r = rate(inventory([]), "accepted", {
      ...withPolicy,
      findings: [],
      evidence: [notFound],
    });
    expect(r.inventoryAssessment?.costs[0]).toMatchObject({
      itemId: "policy-missing",
      cost: 15,
    });
    expect(r.verdict).toMatch(/No privacy policy found\.$/);
  });
});

test("a vendor takes the majority jurisdiction of its items", () => {
  const a = recipient("a.example", { fields: ["identifier"] });
  const b = storage("vendor_id", id);
  const c = storage("vendor_seg", id);
  const tag = (item: { id: string }, jurisdiction: "eu" | "non_eu") => ({
    ...classify(item, "advertising", "independent"),
    vendor: "Vendor",
    jurisdiction,
  });
  const r = rate(
    inventory([
      [a, tag(a, "eu")],
      [b, tag(b, "eu")],
      [c, tag(c, "non_eu")],
    ]),
  );
  expect(r.inventoryAssessment?.costs.every((x) => !x.outsideEu)).toBe(true);
});

test("self-hosted Plausible is labelled as the site's own analytics", () => {
  const scanId = "00000000-0000-4000-8000-000000000002";
  const proxy = recipient("site.example", {
    phases: ["before_choice", "after_accept"],
    fields: ["page_url", "event_name"],
    via: { kind: "first_party_proxy", vendor: "plausible" },
  });
  const r = rate(
    inventory([[proxy, classify(proxy, "analytics", "processor")]]),
    "accepted",
    {
      ...covered,
      id: scanId,
      findings: [{ rule: "policy_available" }],
      evidence: [
        {
          id: "document-1-section-2",
          kind: "declared_first_party",
          scanId,
          excerpt:
            "We use a self-hosted instance of Plausible Analytics on our own servers.",
          retrievedAt: new Date(0).toISOString(),
          observation: { type: "policy_section", heading: "Analytics" },
        },
      ],
    },
  );
  expect(r.inventoryAssessment?.costs[0].label).toBe(
    "Self-hosted Plausible analytics on site.example",
  );
});

describe("fingerprinting", () => {
  const scanId = "7211ca23-5c3b-424c-9b26-14021ab1b81c";
  const visit = (
    consentScenario: "default" | "rejected" | "accepted",
    firstSeen: "before_choice" | "after_choice",
  ) => ({
    id: `browser-fingerprinting-${consentScenario}`,
    kind: "observed_technical",
    scanId,
    consentScenario,
    excerpt: "Fingerprinting.",
    retrievedAt: new Date(0).toISOString(),
    observation: {
      type: "browser_fingerprinting",
      instrumented: true,
      techniques: [
        { technique: "canvas", firstSeen, calls: 4, scripts: [] },
        { technique: "fonts", firstSeen, calls: 90, scripts: [] },
      ],
      vendors: [],
    },
  });
  const scan = (...evidence: object[]) => ({
    ...covered,
    id: scanId,
    evidence,
  });

  test("before the choice it costs 10 plus the consent penalty, in every scenario", () => {
    const costs = (scenario: "default" | "rejected" | "accepted") =>
      rate(inventory([]), scenario, scan(visit("default", "before_choice")))
        .inventoryAssessment!.costs;
    for (const scenario of ["default", "rejected", "accepted"] as const)
      expect(costs(scenario)).toEqual([
        expect.objectContaining({
          itemId: "fingerprinting",
          kind: "fingerprinting",
          cost: 15,
          consentPenalty: true,
          evidenceIds: ["browser-fingerprinting-default"],
        }),
      ]);
    const r = rate(
      inventory([]),
      "accepted",
      scan(visit("default", "before_choice")),
    );
    expect(r.verdict).toBe("Recognizes your browser by fingerprinting.");
    expect(r.inventoryAssessment!.costs[0]!.reason).toMatch(/canvas.*font/i);
  });

  test("after accepting it costs 10, and only in the accept-all rating", () => {
    const report = scan(visit("accepted", "after_choice"));
    expect(
      rate(inventory([]), "accepted", report).inventoryAssessment!.costs,
    ).toEqual([expect.objectContaining({ cost: 10, consentPenalty: false })]);
    expect(
      rate(inventory([]), "default", report).inventoryAssessment!.costs,
    ).toEqual([]);
    expect(
      rate(inventory([]), "rejected", report).inventoryAssessment!.costs,
    ).toEqual([]);
  });

  test("lowers the score and joins the item verdict", () => {
    const ga = storage("_ga", id);
    const rows = inventory([[ga, classify(ga, "analytics", "processor")]]);
    const without = rate(rows, "accepted", scan());
    const withFp = rate(
      rows,
      "accepted",
      scan(visit("default", "before_choice")),
    );
    expect(withFp.score).toBeLessThan(without.score!);
    expect(withFp.verdict).toBe(
      without.verdict + " Also fingerprints your browser.",
    );
  });

  test("a visit with nothing observed costs nothing", () => {
    const empty = visit("default", "before_choice");
    empty.observation.techniques = [];
    expect(
      rate(inventory([]), "accepted", scan(empty)).inventoryAssessment!.costs,
    ).toEqual([]);
  });
});

describe("pay or accept", () => {
  // Like spiegel.de: before a choice only two analytics domains; Accept all
  // then loads the ad stack. The visit's externalDomains covers both parts.
  const scanId = "11111111-1111-4111-8111-111111111111";
  const ads = ["doubleclick.net", "tiktok.com", "criteo.com", "adnxs.com"];
  const analytics = ["adobedtm.com", "tisoomi.com"];
  const visit = {
    id: "browser-consent-accepted",
    kind: "observed_technical",
    url: "https://news.example/",
    excerpt: "visit",
    retrievedAt: "2026-12-01T10:00:00.000Z",
    scanId,
    consentScenario: "accepted",
    observation: {
      type: "browser_consent_counts",
      finalPageKnown: true,
      requests: 300,
      cookies: 0,
      externalDomains: [...analytics, ...ads].sort(),
      domainActivity: [
        ...analytics.map((domain) => ({
          domain,
          requests: 4,
          beforeChoice: 2,
        })),
        ...ads.map((domain) => ({ domain, requests: 6, beforeChoice: 0 })),
      ],
      afterChoice: {
        requests: 280,
        externalDomains: [...analytics, ...ads].sort(),
        acceptedAll: true,
      },
    },
  };
  // An ad ID sent to doubleclick.net after Accept all.
  const fields = {
    id: "browser-network-accepted-1",
    kind: "observed_technical",
    excerpt: "fields",
    retrievedAt: "2026-12-01T10:00:00.000Z",
    scanId,
    consentScenario: "accepted",
    observation: {
      type: "browser_request_fields",
      targetDomain: "securepubads.doubleclick.net",
      scheme: "https",
      relation: "cross_site",
      method: "GET",
      phase: "after_choice",
      fieldCategories: ["identifier", "page_url"],
      sources: ["query"],
      attempts: 1,
      responses: 1,
    },
  };
  const report = {
    id: scanId,
    domain: "news.example",
    evidence: [visit, fields],
  } as never;
  const base = buildStorageInventory(report);
  const inv: StorageInventory = {
    ...base,
    classifications: base.recipients.map((r) =>
      analytics.includes(r.domain)
        ? classify(r, "analytics", "processor")
        : classify(r, "advertising", "independent"),
    ),
    research: [],
  };

  test("ad domains contacted only after Accept all are not before the choice", () => {
    for (const r of inv.recipients)
      expect(r.phases.includes("before_choice"), r.domain).toBe(
        analytics.includes(r.domain),
      );
    const accepted = rate(inv, "accepted");
    expect(accepted.verdict).toBe(
      "Shares browser IDs with advertising companies once you accept.",
    );
    for (const c of accepted.inventoryAssessment!.costs)
      expect(c.consentPenalty, c.label).toBe(
        analytics.some((d) => c.label.endsWith(d)),
      );
  });

  test("the before-choice rating counts only what ran before the choice", () => {
    const before = rate(inv, "default");
    const accepted = rate(inv, "accepted");
    expect(
      before.inventoryAssessment!.costs.map((c) => c.label).sort(),
    ).toEqual(analytics.map((d) => "Data sent to " + d));
    expect(before.verdict).not.toMatch(/before you agree|advertising/);
    expect(before.score!).toBeGreaterThan(accepted.score!);
  });
});

describe("coverage", () => {
  test("counts the pages measured for the scenario being rated", () => {
    const report = {
      consentCoverage: {
        default: "measured",
        rejected: "subscription_required",
        accepted: "control_unavailable",
      },
      pageSample: {
        discovered: 8,
        discoveryLimited: false,
        limit: 8,
        pages: Array.from({ length: 8 }, (_, i) => ({
          url: `https://site.example/p${i}`,
          source: "sitemap",
          coverage: {
            default: "measured",
            rejected: "subscription_required",
            accepted: "control_unavailable",
          },
        })),
      },
    } as never;
    const empty = inventory([]);
    expect(scanCoverage(report, empty, 0, true, "default").pages).toBe(
      "We tested the homepage and 8 other pages.",
    );
    expect(scanCoverage(report, empty, 0, false, "accepted").pages).toBe(
      "We tested the homepage only.",
    );
  });
});

describe("collection limits", () => {
  const consent = storage("c15t", flag, ["before_choice", "after_accept"]);
  const clean = () => inventory([[consent, classify(consent, "consent")]]);
  const visit = (observation: object) => ({
    ...covered,
    id: "scan-1",
    evidence: [
      {
        id: "browser-consent-accepted",
        scanId: "scan-1",
        consentScenario: "accepted",
        observation: {
          type: "browser_consent_counts",
          requests: 30,
          cookies: 1,
          externalDomains: Array.from({ length: 20 }, (_, i) => `d${i}.com`),
          ...observation,
        },
      },
    ],
  });

  test("an inventory past its limit gets the worst score, not a midpoint", () => {
    const r = rate({ ...clean(), truncated: true });
    expect(r.score).toBe(0);
    expect(r.verdict).toMatch(/assume the worst/);
    expect(r.inventoryAssessment?.coverage).toMatch(/^.*Rated 0 because/);
  });

  test("a visit past the outside-domain limit gets the worst score", () => {
    expect(
      rate(clean(), "accepted", visit({ domainLimitReached: true })).score,
    ).toBe(0);
  });

  test("requests or storage past the inspection limit get the worst score", () => {
    expect(
      rate(
        clean(),
        "accepted",
        visit({
          domainLimitReached: false,
          requestInspection: {
            examined: 4096,
            matched: 10,
            limitReached: true,
            overflow: true,
          },
        }),
      ).score,
    ).toBe(0);
    const snapshot = {
      cookies: { total: 1500, inspected: 1000, recognized: [] },
    };
    expect(
      rate(
        clean(),
        "accepted",
        visit({
          domainLimitReached: false,
          storageSummary: { end: snapshot },
        }),
      ).score,
    ).toBe(0);
  });

  test("older visits, whose low limits ordinary sites reached, are not zeroed", () => {
    const legacy = visit({
      storageSummary: {
        end: { cookies: { total: 90, inspected: 64, recognized: [] } },
      },
    });
    expect(rate(clean(), "accepted", legacy).score).toBeGreaterThan(50);
  });

  test("a visit within every limit scores normally", () => {
    expect(
      rate(clean(), "accepted", visit({ domainLimitReached: false })).score,
    ).toBeGreaterThan(50);
  });
});
