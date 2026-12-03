import { describe, expect, it } from "vitest";
import {
  buildNetwork,
  layoutNetwork,
  type NetworkConnection,
  type NetworkSite,
  serviceIcons,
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

describe("serviceIcons", () => {
  const reach = (entries: [string, number][]) => new Map(entries);
  it("puts a scanned site the company owns first", () => {
    expect(
      serviceIcons(
        "company:google",
        "Google",
        reach([["2mdn.net", 3]]),
        new Map([["google.com", "company:google"]]),
      )[0],
    ).toBe("google.com");
  });
  it("then its known homepage, when its domains don't carry its name", () => {
    expect(
      serviceIcons(
        "company:bytedance",
        "ByteDance",
        reach([
          ["tiktokcdn-eu.com", 2],
          ["tiktokv.com", 5],
        ]),
        new Map(),
      ),
    ).toEqual(["tiktok.com", "tiktokv.com", "tiktokcdn-eu.com"]);
  });
  it("prefers domains starting with its name, at their registrable root", () => {
    expect(
      serviceIcons(
        "company:criteo",
        "Criteo",
        reach([
          ["bidswitch.net", 9],
          ["static.criteo.net", 1],
          ["browser-intake-criteo.com", 4],
        ]),
        new Map(),
      ),
    ).toEqual(["criteo.net", "browser-intake-criteo.com", "bidswitch.net"]);
  });
  it("falls back to the domains most sites load, at most four", () => {
    const icons = serviceIcons(
      "company:unknown-co",
      "Unknown Co",
      reach([
        ["a.example", 1],
        ["b.example", 4],
        ["c.example", 2],
        ["d.example", 3],
        ["e.example", 5],
      ]),
      new Map(),
    );
    expect(icons).toEqual(["e.example", "b.example", "d.example", "c.example"]);
  });
});
