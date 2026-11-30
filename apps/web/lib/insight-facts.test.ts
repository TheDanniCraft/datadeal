import { expect, it } from "vitest";
import { insightFacts } from "./insight-facts";

const summary = (
  sites: number,
  tracks: number,
  median: number | null = 60,
) => ({
  sites,
  rated: sites,
  median,
  tracks,
  outside_eu: Math.round(sites / 2),
  fingerprinting: 0,
  cookies_accepted: 10,
});

it("states nothing below the minimum group size", () => {
  expect(insightFacts(summary(20, 10), undefined, [])).toEqual([]);
});

it("reports overall shares and the most common tracker", () => {
  const facts = insightFacts(
    summary(100, 63),
    { tag: "provider:gtm.com", sites: 40 },
    [],
  );
  expect(facts.map((fact) => fact.figure)).toEqual(["63%", "50%", "40%"]);
  expect(facts[2].text).toContain("gtm.com");
  expect(facts.every((fact) => fact.sites === 100)).toBe(true);
});

it("only states group differences that are large enough and well sampled", () => {
  const facts = insightFacts(summary(100, 60), undefined, [
    // 90% vs 60%: stated.
    { tag: "country:de", summary: summary(40, 36) },
    // 65% vs 60%: within chance, not stated.
    { tag: "hosting:us", summary: summary(40, 26) },
    // Large difference but only 10 sites: not stated.
    { tag: "provider:x.com", summary: summary(10, 10) },
  ]);
  // Group facts link to a comparison: two groups in the URL.
  const groups = facts.filter((fact) => fact.href.split("g=").length === 3);
  expect(groups).toHaveLength(1);
  expect(groups[0]).toMatchObject({ figure: "90%", sites: 40 });
  expect(groups[0].text).toContain("sites from Germany");
});

it("names each fact by what it measures, not its value", () => {
  const facts = insightFacts(
    summary(100, 60),
    { tag: "provider:gtm.com", sites: 40 },
    [{ tag: "category:news", summary: summary(40, 36, 40) }],
  );
  expect(facts.map((fact) => fact.key)).toEqual([
    "overall~tracks",
    "overall~outside",
    "overall~top-tracker",
    "category:news~tracks",
    "category:news~median",
  ]);
  expect(
    facts.find((fact) => fact.key === "category:news~tracks")!.text,
  ).toContain("of news sites");
});
