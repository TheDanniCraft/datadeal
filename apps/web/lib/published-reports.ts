import { remember } from "./remember";
import { database } from "./reports";

// Rating every report takes a second. The key changes with the reports; the
// time limit only lets those older than 90 days drop out.
const rated = remember(
  async () => (await database?.recentPublishedDomains({ limit: 5000 })) ?? [],
  { freshForMs: 10 * 60_000, keep: 2 },
);

/** Every site's latest report of the past 90 days with its rating, newest first. */
export const publishedReports = async () =>
  database ? rated(await database.publishedVersion()) : [];
