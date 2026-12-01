/**
 * Re-dates the recipients of stored scoring v2 inventories from each report's
 * own evidence and prints before → after scores. Classifications stay; no
 * model runs. Writes only with --apply.
 *
 *   bun --env-file=.env tools/rescore-inventory.mts            # dry run
 *   bun --env-file=.env tools/rescore-inventory.mts --apply    # save
 */
import { connect } from "../packages/database/index";

const options = process.argv.slice(2);
if (options.some((arg) => arg !== "--apply"))
  throw new Error("Usage: rescore-inventory.mts [--apply]");
const url = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  throw new Error("Local development database required.");
const db = connect(url.href);
try {
  const { reports, changes, applied } = await db.refreshInventoryPhases(
    options.includes("--apply"),
  );
  for (const change of changes) console.log(JSON.stringify(change));
  console.log(
    `${changes.length} of ${reports} reports change.` +
      (applied ? " Saved." : " Dry run: add --apply to save."),
  );
} finally {
  await db.close();
}
