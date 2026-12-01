import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { expect, it } from "vitest";
import { scanReport } from "@datadeal/contracts";
import { connect } from "./index";

const url = process.env.DATADEAL_TEST_DATABASE_URL;

const report = (id: string, domain: string) => ({
  id,
  domain,
  completedAt: new Date().toISOString(),
  partial: false,
  demo: false,
  findings: [],
  evidence: [
    {
      id: "home",
      scanId: id,
      kind: "observed_technical",
      url: `https://${domain}/`,
      retrievedAt: new Date().toISOString(),
      excerpt: "Homepage visit.",
    },
  ],
});

it("builds a valid minimal report for the import tests", () => {
  const parsed = scanReport.safeParse(report(randomUUID(), "x.example.com"));
  expect(parsed.error?.issues ?? []).toEqual([]);
});

it.skipIf(!url)(
  "publishes a local report under this database's scan, answering a waiting request",
  async () => {
    const sql = postgres(url!),
      db = connect(url!);
    const domain = `import-${randomUUID()}.example.com`;
    try {
      // Someone already asked for this site; the import should answer it.
      const waiting = randomUUID();
      await sql`insert into domains(name) values(${domain})`;
      await sql`insert into scans(id, domain, state) values(${waiting}, ${domain}, 'queued')`;
      await sql`insert into scan_jobs(scan_id) values(${waiting})`;
      const local = randomUUID();
      const result = await db.importScan(report(local, domain));
      expect(result).toEqual({ code: "imported", id: waiting });
      const [row] = await sql<
        {
          state: string;
          report: { id: string; evidence: { scanId: string }[] };
        }[]
      >`
        select state, report from scans where id = ${waiting}`;
      expect(row.state).toBe("completed");
      expect(row.report.id).toBe(waiting);
      expect(row.report.evidence[0].scanId).toBe(waiting);
      expect(JSON.stringify(row.report)).not.toContain(local);
      expect(
        await sql`select 1 from scan_jobs where scan_id = ${waiting}`,
      ).toHaveLength(0);
      // A second import adds a new scan.
      const again = await db.importScan(report(randomUUID(), domain));
      expect(again.code).toBe("imported");
      expect((again as { id: string }).id).not.toBe(waiting);
      // Retrying the same report changes nothing.
      const retried = report(randomUUID(), domain);
      const first = await db.importScan(retried);
      expect(await db.importScan(retried)).toEqual(first);
      expect(await db.importScan({ nope: true })).toEqual({ code: "invalid" });
    } finally {
      await sql`delete from scans where domain = ${domain}`;
      await sql`delete from domains where name = ${domain}`;
      await sql.end();
      await db.close();
    }
  },
);
