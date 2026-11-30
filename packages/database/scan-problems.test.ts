import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { connect } from "./index";
import { insertTestUser } from "./test-support";

const url = process.env.DATADEAL_TEST_DATABASE_URL;

describe.skipIf(!url)("Scan problems", () => {
  it("counts repeats, and stays quiet after a dismissal", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "banner." + randomUUID() + ".dd-test.dev";
      await sql`insert into domains(name) values (${domain})`;
      const scanId = randomUUID();
      await sql`insert into scans(id, domain, state) values (${scanId}, ${domain}, 'completed')`;
      const problem = {
        scanId,
        domain,
        kind: "consent_control_missed" as const,
        details: {
          scenarios: ["accepted"],
          outcomes: { accepted: "control_unavailable" },
          banner: { frameUrl: "https://x/", text: "Cookies?", buttons: ["OK"] },
          homepage: `https://${domain}/`,
        },
      };
      expect(await db.reportScanProblem(problem)).toBe(true);
      expect(await db.reportScanProblem(problem)).toBe(true);
      const [open] = (await db.scanProblems()).filter(
        (row) => row.domain === domain,
      );
      expect(open).toMatchObject({ occurrences: 2, details: problem.details });
      const admin = await insertTestUser(sql, "problem-admin");
      expect(await db.decideScanProblem(admin, open.id, "dismissed")).toBe(
        true,
      );
      expect(await db.reportScanProblem(problem)).toBe(false);
      expect(
        (await db.scanProblems()).some((row) => row.domain === domain),
      ).toBe(false);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });
});
