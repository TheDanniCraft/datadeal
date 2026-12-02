import { describe, expect, it } from "vitest";
import {
  buildNetwork,
  layoutNetwork,
  type NetworkConnection,
  type NetworkSite,
  serviceIcon,
} from "./web-network";

const link = (
  domain: string,
  company: string | null = null,
  observed = true,
): NetworkConnection => ({
  domain,
  observed,
  declared: !observed,
  company,
  purpose: company === "Google" ? "advertising" : "unknown",
});

const site = (
  domain: string,
  connections: NetworkConnection[],
): NetworkSite => ({
  domain,
  score: 60,
  grade: "Mixed",
  category: null,
  connections,
});

const sites = [
  site("a.de", [
    link("googletagmanager.com", "Google"),
    link("ads.net"),
    link("only-a.com"),
    link("b.de", null, false),
  ]),
  site("b.de", [link("doubleclick.net", "Google"), link("ads.net")]),
  site("google.com", [link("gstatic.com", "Google")]),
  site("c.de", [link("google.com", "Google")]),
];

describe("web network", () => {
  const { nodes, links } = buildNetwork(sites);
  const byId = new Map(nodes.map((node) => [node.id, node]));

  it("groups a company's domains into one node", () => {
    expect(byId.get("company:google")).toMatchObject({
      kind: "service",
      label: "Google",
      domains: ["doubleclick.net", "googletagmanager.com", "gstatic.com"],
      loadedBy: 3,
      purposes: ["advertising"],
    });
  });

  it("counts what only one site uses instead of drawing it", () => {
    expect(byId.has("only-a.com")).toBe(false);
    expect(byId.get("a.de")!.solo).toBe(1);
    expect(byId.get("ads.net")).toMatchObject({ loadedBy: 2 });
  });

  it("joins scanned sites, dashed when only the policy names the link", () => {
    expect(links).toContainEqual({
      source: "a.de",
      target: "b.de",
      kind: "declared",
    });
    expect(links).toContainEqual({
      source: "c.de",
      target: "google.com",
      kind: "observed",
    });
    // google.com the site loads Google itself: one real link, not also
    // an ownership link.
    expect(
      links.filter(
        (item) =>
          item.source === "google.com" && item.target === "company:google",
      ),
    ).toEqual([
      { source: "google.com", target: "company:google", kind: "observed" },
    ]);
  });

  it("lays the network out the same way every time, without overlap", () => {
    const first = layoutNetwork(sites);
    expect(layoutNetwork(sites)).toEqual(first);
    for (const a of first.nodes) {
      expect(a.x).toBeGreaterThan(0);
      expect(a.y).toBeGreaterThan(0);
      for (const b of first.nodes)
        if (a !== b)
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
    }
  });
});

it("joins a scanned site to the company that owns it", () => {
  const { links } = buildNetwork([
    site("a.de", [
      link("youtube.com", "Google"),
      link("gstatic.com", "Google"),
    ]),
    site("b.de", [link("googletagmanager.com", "Google")]),
    site("youtube.com", []),
  ]);
  expect(links).toContainEqual({
    source: "youtube.com",
    target: "company:google",
    kind: "owner",
  });
});

it("never draws the same pair twice", () => {
  const { links } = buildNetwork([
    site("a.de", [link("google.com", "Google"), link("gstatic.com", "Google")]),
    site("google.com", [link("gstatic.com", "Google")]),
    site("b.de", [link("googletagmanager.com", "Google")]),
  ]);
  const pairs = links.map((item) => item.source + ">" + item.target);
  expect(new Set(pairs).size).toBe(pairs.length);
});

describe("serviceIcon", () => {
  const reach = (entries: [string, number][]) => new Map(entries);
  it("prefers a scanned site the company owns", () => {
    expect(
      serviceIcon(
        "company:google",
        "Google",
        reach([["2mdn.net", 3]]),
        new Map([["google.com", "company:google"]]),
      ),
    ).toBe("google.com");
  });
  it("then a domain named after the company, at its registrable root", () => {
    expect(
      serviceIcon(
        "company:datadog",
        "Datadog",
        reach([
          ["browser-intake-datadoghq.eu", 1],
          ["www.datadoghq.com", 1],
          ["cdn.example-cdn.net", 9],
        ]),
        new Map(),
      ),
    ).toBe("datadoghq.com");
  });
  it("then the domain most sites load", () => {
    expect(
      serviceIcon(
        "company:didomi",
        "Didomi",
        reach([
          ["api.privacy-center.org", 1],
          ["sdk.privacy-center.org", 4],
        ]),
        new Map(),
      ),
    ).toBe("privacy-center.org");
  });
});
