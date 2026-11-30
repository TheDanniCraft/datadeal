import { insightMinimum } from "@datadeal/database";
import { insightFacts, type InsightFact } from "./insight-facts";
import type { database } from "./reports";

type Database = NonNullable<typeof database>;

/** Groups a fact can be about. */
const factGroup = /^(category|country|hosting|provider):/;

/**
 * The facts about all scanned sites as they stand now, computed the same
 * way wherever they are shown or shared.
 */
export async function currentFacts(db: Database): Promise<{
  facts: InsightFact[];
  total: number;
}> {
  const everything = await db.insights([]);
  const groups = everything.facets
    .filter(({ tag, sites }) => sites >= insightMinimum && factGroup.test(tag))
    .slice(0, 8);
  const facts = insightFacts(
    everything.summary,
    everything.facets.find(({ tag }) => tag.startsWith("provider:")),
    await Promise.all(
      groups.map(async ({ tag }) => ({
        tag,
        summary: (await db.insights([tag])).summary,
      })),
    ),
  );
  return { facts, total: everything.summary.sites };
}

/** A fact's address: its key, safe in a URL path. */
export const factPath = (key: string) =>
  "/insights/facts/" + encodeURIComponent(key);
