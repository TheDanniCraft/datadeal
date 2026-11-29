import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");

const directory = new URL("./migrations/", import.meta.url);
const migrations = (await readdir(directory))
  .filter((name) => /^\d{4}_.+\.sql$/.test(name))
  .sort();
const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });

try {
  const applied = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('datadeal-schema-migrations'))`;
    await tx`create table if not exists datadeal_schema_migrations (
      name text primary key, checksum text not null, applied_at timestamptz not null default now()
    )`;
    const recorded =
      await tx`select name, checksum from datadeal_schema_migrations`;
    const checksums = new Map(
      recorded.map(({ name, checksum }) => [name, checksum]),
    );
    // The development migrations 0001-0044 were squashed into one baseline.
    // A database that already ran them has that schema: record the baseline
    // as applied instead of running it, and drop the old ledger rows.
    const baseline = "0001_schema.sql";
    if (!checksums.has(baseline)) {
      const [state] = await tx`select
        to_regclass('scans') is not null as started,
        to_regclass('alert_deliveries') is not null as current`;
      if (state.started) {
        if (!state.current)
          throw new Error(
            "This database predates the squashed schema. Apply the old migrations 0001-0044 from git history first.",
          );
        const source = (
          await readFile(new URL(baseline, directory), "utf8")
        ).replaceAll("\r\n", "\n");
        const checksum = createHash("sha256").update(source).digest("hex");
        await tx`delete from datadeal_schema_migrations where name ~ '^00[0-4][0-9]_' and name <> all(${migrations})`;
        await tx`insert into datadeal_schema_migrations (name, checksum) values (${baseline}, ${checksum})`;
        checksums.set(baseline, checksum);
      }
    }
    const applied = [];
    for (const name of migrations) {
      const source = (
        await readFile(new URL(name, directory), "utf8")
      ).replaceAll("\r\n", "\n");
      const checksum = createHash("sha256").update(source).digest("hex");
      if (checksums.has(name)) {
        if (checksums.get(name) !== checksum)
          throw new Error(`Applied migration changed: ${name}`);
        continue;
      }
      const body = source.trim().match(/^BEGIN;\s*([\s\S]+?)\s*COMMIT;$/i)?.[1];
      if (!body) throw new Error(`Expected transaction wrapper in ${name}`);
      await tx.unsafe(body).simple();
      await tx`insert into datadeal_schema_migrations (name, checksum) values (${name}, ${checksum})`;
      applied.push(name);
    }
    return applied;
  });
  console.log(
    applied.length
      ? `Applied ${applied.length} migrations`
      : "Database schema is up to date",
  );
} finally {
  await sql.end();
}
