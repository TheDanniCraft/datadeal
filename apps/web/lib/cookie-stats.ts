import type { SiteCookie } from "@datadeal/database";
import { findCookie, type CookieEntry } from "./cookies";

type Lifetime = NonNullable<SiteCookie["lifetime"]>;

/** What our scans saw of one cookie. */
export type CookieStats = {
  /** Sites it was found on, A to Z. */
  sites: string[];
  /** Sites where it was there before the visitor chose anything. */
  before: number;
  /** Sites that stored it under their own domain. */
  own: number;
  /** How long it was most often set to stay. */
  lifetime?: Lifetime;
};

export type CookieFigures = {
  /** Sites whose cookies we could list. */
  total: number;
  cookies: Map<string, CookieStats>;
};

/** Counts every cookie of the database once per site. */
export function cookieFigures(
  rows: readonly { domain: string; cookies: readonly SiteCookie[] }[],
): CookieFigures {
  const cookies = new Map<string, CookieStats>();
  const lifetimes = new Map<string, Map<Lifetime, number>>();
  for (const row of rows) {
    const found = new Map<
      CookieEntry,
      { before: boolean; own: boolean; lifetime?: Lifetime }
    >();
    for (const cookie of row.cookies) {
      const entry = findCookie(cookie.name, cookie.site ?? null);
      if (!entry) continue;
      const seen = found.get(entry);
      found.set(entry, {
        before: cookie.before || (seen?.before ?? false),
        own: !cookie.site || (seen?.own ?? false),
        lifetime: seen?.lifetime ?? cookie.lifetime,
      });
    }
    for (const [{ slug }, seen] of found) {
      const stats = cookies.get(slug) ?? { sites: [], before: 0, own: 0 };
      stats.sites.push(row.domain);
      if (seen.before) stats.before++;
      if (seen.own) stats.own++;
      cookies.set(slug, stats);
      if (seen.lifetime) {
        const counts = lifetimes.get(slug) ?? new Map<Lifetime, number>();
        counts.set(seen.lifetime, (counts.get(seen.lifetime) ?? 0) + 1);
        lifetimes.set(slug, counts);
      }
    }
  }
  for (const [slug, counts] of lifetimes)
    cookies.get(slug)!.lifetime = [...counts].sort(
      ([, a], [, b]) => b - a,
    )[0]![0];
  return { total: rows.length, cookies };
}

export const lifetimeLabels: Record<Lifetime, string> = {
  session: "Until the browser closes",
  within_day: "Up to a day",
  within_month: "Up to a month",
  within_year: "Up to a year",
  over_year: "More than a year",
};
