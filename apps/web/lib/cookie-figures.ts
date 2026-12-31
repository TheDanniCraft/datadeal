import { cache } from "react";
import { cookieFigures, type CookieFigures } from "./cookie-stats";
import { database } from "./reports";

const freshForMs = 10 * 60_000;
let kept: { at: number; figures: CookieFigures } | undefined;

/**
 * The figures of the cookie database, counted anew every ten minutes at most.
 * Undefined when they can't be read: the pages then show the texts alone.
 */
export const currentCookieFigures = cache(
  async (): Promise<CookieFigures | undefined> => {
    if (!database) return undefined;
    if (kept && Date.now() - kept.at < freshForMs) return kept.figures;
    try {
      const figures = cookieFigures(await database.siteCookies());
      kept = { at: Date.now(), figures };
      return figures;
    } catch {
      return kept?.figures;
    }
  },
);
