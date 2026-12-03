import { describe, expect, it } from "vitest";
import {
  companyName,
  domainOwners,
  type OwnershipFacts,
} from "./domain-owners";

const fact = (
  domain: string,
  more: Partial<OwnershipFacts> = {},
): OwnershipFacts => ({
  domain,
  certificateOrg: null,
  certificateDomains: [],
  redirectDomain: null,
  ...more,
  certificateDomainCount:
    more.certificateDomainCount ?? more.certificateDomains?.length ?? 0,
});
const votes = (entries: [string, [string, number][]][]) =>
  new Map(entries.map(([domain, list]) => [domain, new Map(list)]));

describe("companyName", () => {
  it("drops legal forms", () => {
    expect(companyName("Meta Platforms, Inc.")).toBe("Meta Platforms");
    expect(companyName("Criteo Technology SAS")).toBe("Criteo Technology");
    expect(companyName("Microsoft Corporation")).toBe("Microsoft");
  });
});

describe("domainOwners", () => {
  it("puts domains on one certificate together, named by the most used company", () => {
    const owners = domainOwners(
      [
        fact("2mdn.net", { certificateDomains: ["doubleclick.net"] }),
        fact("doubleclick.net", {
          certificateDomains: ["2mdn.net"],
          redirectDomain: "google.com",
        }),
      ],
      votes([
        ["doubleclick.net", [["Google", 40]]],
        ["2mdn.net", [["DoubleClick", 3]]],
      ]),
    );
    expect(owners.get("2mdn.net")).toBe("Google");
    expect(owners.get("google.com")).toBe("Google");
  });

  it("joins domains whose validated certificates name the same organisation", () => {
    const owners = domainOwners(
      [
        fact("criteo.net", { certificateOrg: "Criteo Technology SAS" }),
        fact("bidswitch.net", { certificateOrg: "Criteo Technology SAS" }),
      ],
      votes([
        ["criteo.net", [["Criteo", 9]]],
        ["bidswitch.net", [["BidSwitch", 2]]],
      ]),
    );
    expect(owners.get("bidswitch.net")).toBe("Criteo");
  });

  it("falls back to the certificate organisation when no company is known", () => {
    const owners = domainOwners(
      [fact("fbcdn.net", { certificateOrg: "Meta Platforms, Inc." })],
      new Map(),
    );
    expect(owners.get("fbcdn.net")).toBe("Meta Platforms");
  });

  it("leaves a domain without any shared fact to the analyst", () => {
    const owners = domainOwners(
      [fact("tiktokv.com")],
      votes([["tiktokv.com", [["ByteDance", 5]]]]),
    );
    expect(owners.has("tiktokv.com")).toBe(false);
  });

  it("does not join domains through a shared hosting certificate", () => {
    const owners = domainOwners(
      [
        fact("connectad.io", { certificateDomains: ["cloudflaressl.com"] }),
        fact("relevant-digital.com", {
          certificateDomains: ["cloudflaressl.com"],
        }),
      ],
      votes([
        ["connectad.io", [["ConnectAd", 3]]],
        ["relevant-digital.com", [["Relevant Digital", 2]]],
      ]),
    );
    expect(owners.size).toBe(0);
  });

  it("ignores a hosting platform's certificate on a customer's name", () => {
    const owners = domainOwners(
      [
        fact("d3e54v103j8qbb.cloudfront.net", {
          certificateOrg: "Amazon.com, Inc.",
          redirectDomain: "radimpesko.com",
        }),
        fact("d34r8q7sht0t9k.cloudfront.net", {
          certificateOrg: "Amazon.com, Inc.",
        }),
      ],
      votes([
        ["d3e54v103j8qbb.cloudfront.net", [["Amazon", 4]]],
        ["radimpesko.com", [["Radim Peško", 1]]],
      ]),
    );
    expect(owners.get("d3e54v103j8qbb.cloudfront.net")).toBe("Radim Peško");
    expect(owners.has("d34r8q7sht0t9k.cloudfront.net")).toBe(false);
  });

  it("ignores a mass certificate, organisation included", () => {
    const owners = domainOwners(
      [
        fact("shop-a.de", {
          certificateOrg: "Big CDN, Inc.",
          certificateDomains: ["shop-b.de"],
          certificateDomainCount: 80,
        }),
        fact("shop-b.de", {
          certificateOrg: "Big CDN, Inc.",
          certificateDomains: ["shop-a.de"],
          certificateDomainCount: 80,
        }),
      ],
      votes([
        ["shop-a.de", [["Shop A", 2]]],
        ["shop-b.de", [["Shop B", 2]]],
      ]),
    );
    expect(owners.size).toBe(0);
  });
});
