import { insightMinimum } from "@datadeal/database";
import { categoryPlural, insightsHref, tagLabel } from "./insight-tags";
import type { SiteCategory } from "@datadeal/contracts";

type Summary = {
  sites: number;
  rated: number;
  median: number | null;
  /** Of the rated sites: without a rating this is unknown. */
  tracks: number;
  outside_eu: number;
  fingerprinting: number;
  cookies_accepted: number | null;
};

export type InsightFact = {
  /**
   * Names the fact, not its value, so a shared link keeps working as the
   * numbers change: "overall~tracks", "country:de~median".
   */
  key: string;
  /** The headline figure, e.g. "63%". */
  figure: string;
  text: string;
  /** How many sites the fact rests on. */
  sites: number;
  href: string;
};

const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;

/** Shares compared between a group and all sites; lower is better for each. */
const shares = [
  ["tracks", "track you before you choose"],
  ["outside_eu", "send data outside the EU"],
  ["fingerprinting", "fingerprint your browser"],
] as const;

/** The sites a share is measured on. */
const base = (summary: Summary, key: (typeof shares)[number][0]) =>
  key === "tracks" ? summary.rated : summary.sites;

/** A gap smaller than this is within what a small sample can do by chance. */
const meaningfulShare = 10;
const meaningfulScore = 5;

/**
 * Statements about the scanned sites, each resting on at least
 * `insightMinimum` sites and linking to the figures behind it. Overall facts
 * first, then groups that differ clearly from the average.
 */
export function insightFacts(
  all: Summary,
  topTracker: { tag: string; sites: number } | undefined,
  groups: { tag: string; summary: Summary }[],
): InsightFact[] {
  const facts: InsightFact[] = [];
  if (all.sites < insightMinimum) return facts;

  if (all.rated >= insightMinimum)
    facts.push({
      key: "overall~tracks",
      figure: percent(all.tracks, all.rated) + "%",
      text: `of the rated sites track you before you choose anything in their cookie banner.`,
      sites: all.rated,
      href: insightsHref(["tracks:before-choice"]),
    });
  const outside = percent(all.outside_eu, all.sites);
  facts.push({
    key: "overall~outside",
    figure: outside + "%",
    text: `of the scanned sites send data to companies outside the EU.`,
    sites: all.sites,
    href: insightsHref(["data:outside-eu"]),
  });
  if (topTracker && topTracker.sites >= 2)
    facts.push({
      key: "overall~top-tracker",
      figure: percent(topTracker.sites, all.sites) + "%",
      text: `of the sites contact ${tagLabel(topTracker.tag)}, the most common outside service.`,
      sites: all.sites,
      href: insightsHref([topTracker.tag]),
    });

  for (const { tag, summary } of groups) {
    if (summary.sites < insightMinimum) continue;
    const name = groupName(tag);
    for (const [key, verb] of shares) {
      const sites = base(summary, key);
      if (sites < insightMinimum) continue;
      const group = percent(summary[key], sites);
      const overall = percent(all[key], base(all, key));
      if (Math.abs(group - overall) < meaningfulShare) continue;
      facts.push({
        key: `${tag}~${key}`,
        figure: group + "%",
        text: `of ${name} ${verb}, against ${overall}% of all ${key === "tracks" ? "rated" : "scanned"} sites.`,
        sites,
        href: insightsHref([], [tag]),
      });
    }
    if (
      summary.median !== null &&
      all.median !== null &&
      Math.abs(summary.median - all.median) >= meaningfulScore
    )
      facts.push({
        key: `${tag}~median`,
        figure: String(summary.median),
        text: `is the median score of ${name}, against ${all.median} for all scanned sites.`,
        sites: summary.sites,
        href: insightsHref([], [tag]),
      });
  }
  return facts;
}

/** "country:de" → "sites from Germany", "provider:x" → "sites using x". */
function groupName(tag: string) {
  const [kind, value] = tag.split(":");
  if (kind === "category")
    return categoryPlural[value as SiteCategory] ?? "sites of this kind";
  if (kind === "country") return `sites from ${tagLabel(tag)}`;
  if (kind === "hosting")
    return `sites hosted in ${tagLabel(tag, { short: true })}`;
  if (kind === "provider") return `sites using ${tagLabel(tag)}`;
  return `sites that ${tagLabel(tag).toLowerCase()}`;
}
