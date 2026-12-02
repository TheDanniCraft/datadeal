import { describe, expect, it, test } from "vitest";
import { outsideDomainsCapped } from "./index";
import {
  browserScanUpload,
  browserScansAgree,
  domainListsAgree,
  type BrowserScanFacts,
} from "./browser-scan";

const ads = (n: number, prefix = "ad") =>
  Array.from({ length: n }, (_, i) => `${prefix}${i}.example`);

describe("domainListsAgree", () => {
  it("accepts two loads of an ad-heavy page that show different auctions", () => {
    // 12 shared, 8 different on each side: the old 70% overlap rule failed this.
    expect(
      domainListsAgree(
        [...ads(12), ...ads(8, "left")],
        [...ads(12), ...ads(8, "right")],
      ),
    ).toBe(true);
  });

  it("accepts a list cut off at 20 inside a longer one", () => {
    expect(domainListsAgree(ads(20), ads(90))).toBe(true);
  });

  it("rejects invented domains, however short the lists", () => {
    expect(domainListsAgree(["a.example", "b.example"], ["c.example"])).toBe(
      false,
    );
    expect(domainListsAgree(ads(10), ads(10, "fake"))).toBe(false);
  });

  it("lets an empty list match only a nearly empty one", () => {
    expect(domainListsAgree([], [])).toBe(true);
    expect(domainListsAgree([], ["late.example"])).toBe(true);
    expect(domainListsAgree([], ads(5))).toBe(false);
  });
});

describe("browserScansAgree", () => {
  const facts = (
    coverage: BrowserScanFacts["coverage"],
    scenarios: BrowserScanFacts["scenarios"],
  ): BrowserScanFacts => ({
    coverage,
    domains: [...new Set(Object.values(scenarios ?? {}).flat())].sort(),
    scenarios,
  });
  const server = facts(
    {
      default: "measured",
      rejected: "control_unavailable",
      accepted: "control_unavailable",
    },
    { default: ads(4) },
  );
  const volunteer = facts(
    { default: "measured", rejected: "measured", accepted: "measured" },
    { default: ads(4), rejected: ads(2), accepted: ads(40, "after") },
  );

  it("compares only visits both sides measured", () => {
    // The volunteer's browser found a banner the server didn't: its
    // after-accept domains have nothing to be compared with.
    expect(browserScansAgree(volunteer, server, { matchCoverage: false })).toBe(
      true,
    );
  });

  it("still requires the same consent outcomes between two volunteers", () => {
    expect(browserScansAgree(volunteer, server)).toBe(false);
  });

  it("falls back to all domains for facts stored without visits", () => {
    const legacy = { coverage: server.coverage, domains: ads(4) };
    expect(browserScansAgree(legacy, server)).toBe(true);
    expect(
      browserScansAgree({ ...legacy, domains: ads(4, "fake") }, server),
    ).toBe(false);
  });
});

describe("outsideDomainsCapped", () => {
  const twenty = Array.from({ length: 20 }, (_, i) => `d${i}.com`);
  test("trusts the flag on new visits, whatever the list length", () => {
    expect(
      outsideDomainsCapped({
        domainLimitReached: false,
        externalDomains: twenty,
      }),
    ).toBe(false);
    expect(
      outsideDomainsCapped({ domainLimitReached: true, externalDomains: [] }),
    ).toBe(true);
  });
  test("treats a full list of 20 on older visits as cut off", () => {
    expect(outsideDomainsCapped({ externalDomains: twenty })).toBe(true);
    expect(
      outsideDomainsCapped({
        externalDomains: [],
        afterChoice: { externalDomains: twenty },
      }),
    ).toBe(true);
    expect(outsideDomainsCapped({ externalDomains: twenty.slice(1) })).toBe(
      false,
    );
  });
});

describe("browserScanUpload", () => {
  const upload = {
    domain: "example.com",
    homepageUrl: "https://example.com/",
    collector: { browser: "chrome", version: "131", extension: "0.1.3" },
    coverage: {
      default: "untested",
      rejected: "untested",
      accepted: "untested",
    },
    visits: [],
    pages: [],
  };
  const shape = (extra: object) =>
    browserScanUpload.shape.blockedRequests.safeParse(
      (extra as { blockedRequests?: unknown }).blockedRequests,
    ).success;

  it("accepts uploads without blocked requests, and older ones without the field", () => {
    expect(shape({ ...upload, blockedRequests: 0 })).toBe(true);
    expect(shape(upload)).toBe(true);
  });

  it("refuses an upload whose visits had requests blocked in the browser", () => {
    expect(shape({ ...upload, blockedRequests: 3 })).toBe(false);
  });
});
