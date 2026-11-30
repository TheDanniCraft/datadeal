import { siteCategories, type SiteCategory } from "@datadeal/contracts";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const region = (code: string) => {
  try {
    return regionNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
};

/** The groups a tag can belong to, in the order the insights page lists them. */
export const tagGroups = [
  ["category", "Site type"],
  ["purpose", "Purpose"],
  ["company", "Company"],
  ["country", "Country"],
  ["hosting", "Hosted in"],
  ["provider", "Trackers and services"],
  ["behaviour", "Behaviour"],
  ["grade", "Rating"],
] as const;

export function tagGroup(tag: string): (typeof tagGroups)[number][0] {
  const kind = tag.split(":")[0];
  if (
    kind === "category" ||
    kind === "purpose" ||
    kind === "company" ||
    kind === "country" ||
    kind === "hosting" ||
    kind === "provider"
  )
    return kind;
  if (kind === "grade") return "grade";
  return "behaviour";
}

/** What outside services are for, as the inventory analyst grouped them. */
const purposeLabels: Record<string, string> = {
  advertising: "Advertising",
  analytics: "Analytics",
  needed: "Needed to run the site",
};

/**
 * A company tag back to a name: "google" → "Google", "vg-wort" → "VG Wort".
 * Short words are usually initials.
 */
function companyName(slug: string) {
  return slug
    .split("-")
    .map((word) =>
      word.length <= 3 && !/^(de|of|the|and)$/.test(word)
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

const behaviour: Record<string, string> = {
  "uses:fingerprinting": "Fingerprints your browser",
  "tracks:before-choice": "Tracks before you choose",
  "data:outside-eu": "Sends data outside the EU",
  "banner:fair": "Fair cookie banner",
  "banner:nudge": "Banner nudges to accept",
  "banner:other": "Banner with other issues",
};

/**
 * "country:de" → "Germany", "provider:hotjar.com" → "hotjar.com". `short`
 * drops the "Hosted in" prefix where a heading already says it.
 */
export function tagLabel(tag: string, { short = false } = {}) {
  const [kind, value = ""] = tag.split(":");
  if (behaviour[tag]) return behaviour[tag];
  if (kind === "category")
    return siteCategories[value as SiteCategory] ?? value;
  if (kind === "purpose") return purposeLabels[value] ?? value;
  if (kind === "company") return companyName(value);
  if (kind === "country") return region(value);
  if (kind === "hosting") return (short ? "" : "Hosted in ") + region(value);
  if (kind === "grade") return value.charAt(0).toUpperCase() + value.slice(1);
  if (kind === "tld") return "." + value;
  return value;
}

/** At most this many groups side by side. */
export const maxGroups = 3;

/**
 * The insights URL for these groups, each a list of tags every site in it
 * carries. One group filters; more compare them side by side.
 */
export function insightsHref(...groups: readonly (readonly string[])[]) {
  const kept = groups.slice(0, maxGroups);
  if (kept.length <= 1 && !kept[0]?.length) return "/insights";
  const query = new URLSearchParams(kept.map((tags) => ["g", tags.join(",")]));
  return "/insights?" + query.toString();
}

/**
 * The groups in an insights URL's `g` parameters; one empty group (all
 * sites) when there are none. `clean` validates each group's tags.
 */
export function parseGroups(
  value: string | string[] | undefined,
  clean: (tags: string[]) => string[],
): string[][] {
  const groups = (value === undefined ? [] : [value].flat())
    .slice(0, maxGroups)
    .map((group) => clean(group.split(",").filter(Boolean)));
  return groups.length ? groups : [[]];
}

/** "Germany + hotjar.com", or "All sites" for no filter. */
export const groupName = (tags: readonly string[]) =>
  tags.length ? tags.map((tag) => tagLabel(tag)).join(" + ") : "All sites";

/** A category as a group of sites: "news sites", "shops". */
export const categoryPlural: Record<SiteCategory, string> = {
  shop: "shops",
  news: "news sites",
  social: "social networks",
  search: "search engines",
  portal: "portals",
  streaming: "streaming sites",
  software: "software and tech sites",
  finance: "banking and finance sites",
  health: "health sites",
  travel: "travel sites",
  public: "government and public sites",
  education: "education and reference sites",
  entertainment: "games and entertainment sites",
  other: "other sites",
};
