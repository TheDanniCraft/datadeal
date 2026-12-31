import { describe, expect, it } from "vitest";
import { scanReport } from "@datadeal/contracts";
import { methodologyVersion } from "@datadeal/scoring";
import {
  connectionFilter,
  matchesConnection,
  parseTags,
  siteFacts,
} from "./site-facts";

function report(
  domain: string,
  outside: string[],
  extra: { hosting?: string; fingerprinting?: boolean } = {},
) {
  const id = "6f1d2c3b-4a59-4e6f-8a7b-9c0d1e2f3a4b";
  const completedAt = new Date().toISOString();
  const rating = {
    methodologyVersion,
    score: 65,
    grade: "Mixed",
    confidence: "Low",
    verdict: "Use with caution.",
    adjustments: [],
  };
  return scanReport.parse({
    id,
    domain,
    demo: false,
    partial: false,
    completedAt,
    findings: [],
    scoring: rating,
    rejectedScoring: rating,
    acceptAllScoring: rating,
    consentCoverage: {
      default: "measured",
      accepted: "measured",
      rejected: "untested",
    },
    evidence: [
      ...(["default", "accepted"] as const).map((scenario, index) => ({
        id: "browser-consent-" + scenario,
        scanId: id,
        kind: "observed_technical",
        consentScenario: scenario,
        url: `https://${domain}/`,
        retrievedAt: completedAt,
        excerpt: "Observed consent run.",
        observation: {
          type: "browser_consent_counts",
          requests: 4,
          cookies: 3 + index * 10,
          externalDomains: outside,
          finalPageKnown: true,
        },
      })),
      ...(extra.hosting
        ? [
            {
              id: "hosting",
              scanId: id,
              kind: "inferred_infrastructure",
              url: `https://${domain}/`,
              retrievedAt: completedAt,
              excerpt: "Hosting.",
              observation: { type: "hosting", networkCountry: extra.hosting },
            },
          ]
        : []),
    ],
  });
}

describe("site facts", () => {
  it("tags a site with its country, hosting, providers and grade", () => {
    const facts = siteFacts(
      report("shop.de", ["hotjar.com", "cdn.example.org"], { hosting: "US" }),
    );
    expect(facts.country).toBe("de");
    expect(facts.hostingCountry).toBe("us");
    expect(facts.cookies).toEqual({ default: 3, accepted: 13 });
    expect(facts.tags).toEqual(
      expect.arrayContaining([
        "country:de",
        "tld:de",
        "hosting:us",
        "provider:hotjar.com",
        // Connections are counted by registrable domain, as in the report.
        "provider:example.org",
        "data:outside-eu",
      ]),
    );
    expect(facts.tags.some((tag) => tag.startsWith("grade:"))).toBe(true);
  });

  it("gives generic country domains no country", () => {
    expect(siteFacts(report("tool.io", [])).country).toBeNull();
    expect(siteFacts(report("tool.io", [])).tags).not.toContain("country:io");
    expect(siteFacts(report("example.com", [])).country).toBeNull();
    // .uk is GB in ISO codes, which maps and country names use.
    expect(siteFacts(report("news.co.uk", [])).country).toBe("gb");
  });

  it("does not list the site itself as a provider", () => {
    expect(
      siteFacts(report("news.de", ["news.de", "ads.net"])).providers,
    ).toEqual(["ads.net"]);
  });

  it("keeps only well-formed tags from a query", () => {
    expect(
      parseTags([
        "Country:DE",
        "provider:hotjar.com",
        "provider:hotjar.com",
        "nonsense",
        "x:" + "a".repeat(200),
        "drop table",
      ]),
    ).toEqual(["country:de", "provider:hotjar.com"]);
  });
});

it("tags the site type the analyst read", () => {
  const typed = scanReport.parse({
    ...report("shop.example", []),
    siteCategory: { category: "shop", confidence: "high", model: "test" },
  });
  const facts = siteFacts(typed);
  expect(facts.category).toBe("shop");
  expect(facts.tags).toContain("category:shop");
  expect(siteFacts(report("plain.example", [])).category).toBeNull();
});

it("adds policy-named recipients and tags companies and purposes", () => {
  const base = report("studio.de", ["googletagmanager.com"]);
  const typed = scanReport.parse({
    ...base,
    evidence: [
      ...base.evidence,
      {
        id: "policy-booking",
        scanId: base.id,
        kind: "declared_first_party",
        url: "https://studio.de/privacy",
        retrievedAt: base.completedAt,
        excerpt:
          "The contact page can open a booking interface provided by Morgen.",
        observation: {
          type: "policy_section",
          topic: "sharing",
          heading: "Booking",
          providerHosts: ["www.morgen.so"],
        },
      },
    ],
    storageInventory: {
      version: 1,
      model: "test",
      promptVersion: "1",
      storage: [],
      recipients: [
        {
          id: "rc-0123456789ab",
          domain: "googletagmanager.com",
          fields: [],
          phases: ["before_choice"],
          answered: true,
          evidenceIds: ["browser-consent-default"],
          linkedIdentifier: false,
        },
      ],
      classifications: [
        {
          itemId: "rc-0123456789ab",
          vendor: "Google Tag Manager",
          purpose: "analytics",
          basis: "none",
          reason: "Loads analytics tags.",
          confidence: "high",
          controller: "processor",
          jurisdiction: "non_eu",
        },
      ],
      research: [],
      truncated: false,
    },
  });
  const facts = siteFacts(typed, new Map([["Google Tag Manager", "Google"]]));
  expect(facts.connections).toContainEqual({
    domain: "morgen.so",
    observed: false,
    declared: true,
    company: null,
    companyTag: null,
    vendorCompany: null,
    hosts: [],
    purpose: "unknown",
  });
  expect(facts.tags).toEqual(
    expect.arrayContaining(["company:google", "purpose:analytics"]),
  );
  // Only seen connections count as contacting a service.
  expect(facts.tags).not.toContain("provider:morgen.so");
});

it("narrows connections by purpose, company and service", () => {
  const filter = connectionFilter([
    "category:news",
    "purpose:advertising",
    "company:google",
  ]);
  expect(filter).toEqual({
    purposes: ["advertising"],
    companies: ["google"],
    providers: [],
  });
  const ad = {
    observed: true,
    purpose: "advertising" as const,
    companyTag: "google",
    domain: "doubleclick.net",
  };
  expect(matchesConnection(ad, filter)).toBe(true);
  expect(matchesConnection({ ...ad, purpose: "needed" }, filter)).toBe(false);
  expect(matchesConnection({ ...ad, companyTag: "meta" }, filter)).toBe(false);
  // No connection filter: every connection counts.
  expect(matchesConnection(ad, connectionFilter(["country:de"]))).toBe(true);
});

it("lists each cookie by name, terms and when it appeared", () => {
  const base = report("studio.de", []);
  const item = {
    mechanism: "cookie",
    value: { length: "medium", shape: "other", identifierLike: true },
    evidenceIds: ["browser-consent-default"],
  } as const;
  const facts = siteFacts(
    scanReport.parse({
      ...base,
      storageInventory: {
        version: 1,
        model: "test",
        promptVersion: "1",
        recipients: [],
        classifications: [],
        research: [],
        truncated: false,
        storage: [
          {
            ...item,
            id: "st-000000000001",
            name: "_ga",
            scope: "same_site",
            site: "studio.de",
            lifetime: "persistent",
            expiry: "over_year",
            phases: ["before_choice", "after_accept"],
          },
          {
            ...item,
            id: "st-000000000002",
            name: "IDE",
            scope: "outside_site",
            site: "doubleclick.net",
            lifetime: "persistent",
            phases: ["after_accept"],
          },
          {
            ...item,
            id: "st-000000000003",
            mechanism: "local_storage",
            name: "theme",
            scope: "same_site",
            lifetime: "persistent",
            phases: ["after_accept"],
          },
        ],
      },
    }),
  );
  expect(facts.cookieNames).toEqual([
    { name: "_ga", lifetime: "over_year", before: true },
    { name: "IDE", site: "doubleclick.net", before: false },
  ]);
  expect(siteFacts(base).cookieNames).toBeNull();
});
