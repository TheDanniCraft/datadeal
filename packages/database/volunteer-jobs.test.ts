import { randomBytes, randomUUID } from "node:crypto";
import { methodologyVersion } from "@datadeal/scoring";
import { browserScanUpload } from "@datadeal/contracts/browser-scan";
import postgres from "postgres";
import { beforeEach, describe, expect, it } from "vitest";
import { applyReportPoints, connect } from "./index";
import { combinedCredibility, credibilityFrom } from "./collector-trust";
import { insertTestUser, resetTestQueue } from "./test-support";

const url = process.env.DATADEAL_TEST_DATABASE_URL;

function upload(domain: string, outside: string[]) {
  const at = new Date().toISOString();
  return browserScanUpload.parse({
    domain,
    homepageUrl: `https://${domain}/`,
    collector: { browser: "firefox", version: "140", extension: "0.1.0" },
    coverage: {
      default: "measured",
      rejected: "untested",
      accepted: "measured",
    },
    visits: (["default", "accepted"] as const).map((scenario) => ({
      scenario,
      visitedUrl: `https://${domain}/`,
      observation: {
        type: "browser_consent_counts",
        freshContext: true,
        finalPageKnown: true,
        capture: { navigationStartedAt: at, endSnapshotAt: at, settleMs: 5000 },
        requests: 10,
        cookies: 2,
        externalDomains: outside,
      },
      network: [],
    })),
    pages: [
      { url: `https://${domain}/`, html: "<html><title>Home</title></html>" },
    ],
  });
}

function workerReport(id: string, domain: string, outside: string[]) {
  const completedAt = new Date().toISOString();
  const rating = {
    methodologyVersion,
    score: 65,
    grade: "Mixed",
    confidence: "Low",
    verdict: "Use with caution.",
    adjustments: [],
  };
  return {
    id,
    domain,
    demo: false,
    partial: false,
    completedAt,
    findings: [],
    scoring: rating,
    rejectedScoring: rating,
    acceptAllScoring: rating,
    consentCoverage: {
      default: "measured",
      accepted: "measured",
      rejected: "untested",
    },
    evidence: (["default", "accepted"] as const).map((scenario) => ({
      id: "browser-consent-" + scenario,
      scanId: id,
      kind: "observed_technical",
      consentScenario: scenario,
      url: `https://${domain}/`,
      retrievedAt: completedAt,
      excerpt: "Observed consent run.",
      observation: {
        type: "browser_consent_counts",
        requests: 4,
        cookies: 1,
        externalDomains: outside,
        finalPageKnown: true,
      },
    })),
  };
}

describe.skipIf(!url)("PostgreSQL work mode", () => {
  beforeEach(async () => {
    const sql = postgres(url!);
    try {
      await resetTestQueue(sql);
      // Earlier runs' blocked test sites and reports must not be handed out
      // again (published reports become check runs for 14 days).
      await sql`update scans set failure = null where domain like '%.dd-test.dev'`;
      // Earlier runs' visitor-published reports must not come up for re-checks.
      await sql`update scans set withdrawn_at = now()
        where report->>'collectedBy' = 'visitor_browser' and withdrawn_at is null`;
      await sql`update scans set requested_at = now() - interval '60 days'
        where domain ~ '(^|\.)(example\.(com|org|net)|dd-test\.dev|example|test)$'
          and state in ('completed', 'partially_completed')`;
    } finally {
      await sql.end();
    }
  });

  /** A device with a long record of passed spot checks. */
  async function trustedDevice(sql: postgres.Sql, userId: string) {
    const db = connect(url!);
    try {
      const device = await db.createVolunteerDevice(
        userId,
        randomBytes(32).toString("hex"),
      );
      const domain = "record." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, requested_at)
        values (${scanId}, ${domain}, 'failed', now() - interval '60 days')`;
      for (let index = 0; index < 20; index++)
        await sql`insert into volunteer_jobs(id, user_id, domain, kind, scan_id, device_id,
            expires_at, completed_at, outcome)
          values (${randomUUID()}, ${userId}, ${domain}, 'verify', ${scanId}, ${device},
            now(), now(), 'accepted')`;
      return device;
    } finally {
      await db.close();
    }
  }

  async function balance(sql: postgres.Sql, userId: string) {
    const [row] = await sql<{ balance: number }[]>`
      select balance from report_point_accounts where user_id = ${userId}`;
    return row?.balance ?? 0;
  }

  it("hands a blocked site to two browsers and pays both once they agree", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "blocked." + randomUUID() + ".dd-test.dev";
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, failure) values (${randomUUID()}, ${domain}, 'failed', 'blocked')`;
      const [first, second] = [
        await insertTestUser(sql, "volunteer-a"),
        await insertTestUser(sql, "volunteer-b"),
      ];

      const device = await trustedDevice(sql, first);
      const job = await db.nextVolunteerJob(
        first,
        device,
        undefined,
        () => 0.99,
      );
      expect(job).toMatchObject({
        status: "job",
        job: { domain, kind: "blocked" },
      });
      if (job.status !== "job") throw new Error("expected a job");
      // An unfinished job is handed back, and nobody else gets the site meanwhile.
      expect(await db.nextVolunteerJob(first, device)).toEqual(job);
      expect(await db.nextVolunteerJob(second)).toEqual({ status: "none" });

      const outside = ["cdn.dd-test.dev", "ads.dd-test.dev"];
      expect(
        await db.submitVolunteerResult(
          first,
          job.job.id,
          upload(domain, outside),
        ),
      ).toEqual({ status: "pending" });
      expect(await balance(sql, first)).toBe(0);
      // A finished job cannot be sent twice.
      expect(
        await db.submitVolunteerResult(
          first,
          job.job.id,
          upload(domain, outside),
        ),
      ).toEqual({ status: "not_found" });

      const confirm = await db.nextVolunteerJob(second);
      expect(confirm).toMatchObject({ status: "job", job: { domain } });
      if (confirm.status !== "job") throw new Error("expected a job");
      // Another person's job cannot be answered.
      expect(
        await db.submitVolunteerResult(
          first,
          confirm.job.id,
          upload(domain, outside),
        ),
      ).toEqual({ status: "not_found" });
      expect(
        await db.submitVolunteerResult(
          second,
          confirm.job.id,
          upload(domain, outside),
        ),
      ).toEqual({ status: "accepted" });

      expect(await balance(sql, first)).toBe(25);
      expect(await balance(sql, second)).toBe(25);
      const [queued] =
        await sql`select j.upload_id from scans s join scan_jobs j on j.scan_id = s.id
        where s.domain = ${domain} and s.state = 'queued'`;
      expect(queued?.upload_id).toBeTruthy();
      // (accepted also counts the 20 spot checks behind the trusted device)
      expect(await db.volunteerSummary(first)).toMatchObject({ points: 25 });
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("cross-checks a waiting worker scan and pays only when the worker agrees", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const outside = ["cdn.dd-test.dev"];
      const run = async (label: string, measured: string[]) => {
        const domain = label + "." + randomUUID() + ".dd-test.dev";
        const scanId = randomUUID();
        await sql`insert into domains(name) values (${domain})`;
        await sql`insert into scans(id, domain, state) values (${scanId}, ${domain}, 'queued')`;
        await sql`insert into scan_jobs(scan_id) values (${scanId})`;
        const user = await insertTestUser(sql, "verifier-" + label);
        const job = await db.nextVolunteerJob(user);
        expect(job).toMatchObject({
          status: "job",
          job: { domain, kind: "verify" },
        });
        if (job.status !== "job") throw new Error("expected a job");
        expect(
          await db.submitVolunteerResult(
            user,
            job.job.id,
            upload(domain, measured),
          ),
        ).toEqual({ status: "pending" });
        const claimed = await db.claim();
        expect(claimed?.id).toBe(scanId);
        await db.finish(
          scanId,
          claimed!.owner,
          workerReport(scanId, domain, outside),
        );
        const [row] = await sql<{ outcome: string }[]>`
          select outcome from volunteer_jobs where id = ${job.job.id}`;
        return { outcome: row.outcome, points: await balance(sql, user) };
      };
      expect(await run("agree", outside)).toEqual({
        outcome: "accepted",
        points: 5,
      });
      expect(
        await run("differ", ["other.dd-test.dev", "more.dd-test.dev"]),
      ).toEqual({
        outcome: "disagreed",
        points: 0,
      });
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("counts a confirmation only from another device and another network", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const outside = ["cdn.dd-test.dev"];
      const net = (n: number) => String(n).repeat(64).slice(0, 64);
      const run = async (label: string, secondNetwork: string) => {
        const domain = label + "." + randomUUID() + ".dd-test.dev";
        // Only this run's site may be handed out.
        await sql`update scans set failure = null where domain like '%.dd-test.dev'`;
        await sql`insert into domains(name) values (${domain})`;
        await sql`insert into scans(id, domain, state, failure) values (${randomUUID()}, ${domain}, 'failed', 'blocked')`;
        const results: string[] = [];
        for (const [index, network] of [net(1), secondNetwork].entries()) {
          const user = await insertTestUser(sql, `${label}-${index}`);
          const device =
            index === 0
              ? await trustedDevice(sql, user)
              : await db.createVolunteerDevice(
                  user,
                  randomBytes(32).toString("hex"),
                );
          const job = await db.nextVolunteerJob(user, device, network);
          if (job.status !== "job") throw new Error("expected a job");
          const result = await db.submitVolunteerResult(
            user,
            job.job.id,
            upload(domain, outside),
          );
          results.push(result.status);
        }
        return results;
      };
      // Two accounts on one network: the second scan waits, it confirms nothing.
      expect(await run("same-net", net(1))).toEqual(["pending", "pending"]);
      expect(await run("other-net", net(2))).toEqual(["pending", "accepted"]);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("keeps a site off-limits only while the person's own scan waits", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "again." + randomUUID() + ".dd-test.dev";
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, failure, requested_at)
        values (${randomUUID()}, ${domain}, 'failed', 'blocked', now() - interval '1 hour')`;
      const user = await insertTestUser(sql, "returning-volunteer");
      const first = await db.nextVolunteerJob(user);
      if (first.status !== "job") throw new Error("expected a job");
      await db.submitVolunteerResult(user, first.job.id, upload(domain, []));
      // Waiting for confirmation: not handed to the same person again.
      expect(await db.nextVolunteerJob(user)).toEqual({ status: "none" });
      // A newer scan is due (blocked again): the site is open to them again.
      await sql`insert into scans(id, domain, state, failure) values (${randomUUID()}, ${domain}, 'failed', 'blocked')`;
      expect(await db.nextVolunteerJob(user)).toMatchObject({
        status: "job",
        job: { domain },
      });
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("quietly stops counting a device that keeps disagreeing with the worker", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const user = await insertTestUser(sql, "careless-volunteer");
      const device = await db.createVolunteerDevice(
        user,
        randomBytes(32).toString("hex"),
      );
      for (const round of [1, 2]) {
        const domain = `check-${round}.` + randomUUID() + ".dd-test.dev";
        const scanId = randomUUID();
        await sql`insert into domains(name) values (${domain})`;
        await sql`insert into scans(id, domain, state) values (${scanId}, ${domain}, 'queued')`;
        await sql`insert into scan_jobs(scan_id) values (${scanId})`;
        const job = await db.nextVolunteerJob(user, device);
        if (job.status !== "job") throw new Error("expected a job");
        await db.submitVolunteerResult(
          user,
          job.job.id,
          upload(domain, ["invented-1.dd-test.dev", "invented-2.dd-test.dev"]),
        );
        const claimed = await db.claim();
        await db.finish(
          scanId,
          claimed!.owner,
          workerReport(scanId, domain, ["cdn.dd-test.dev"]),
        );
      }
      const [row] = await sql<{ untrusted: boolean }[]>`
        select untrusted_at is not null as untrusted from volunteer_devices where id = ${device}`;
      expect(row.untrusted).toBe(true);
      // Its next blocked-site result is kept but can never confirm anything.
      const domain = "after." + randomUUID() + ".dd-test.dev";
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, failure) values (${randomUUID()}, ${domain}, 'failed', 'blocked')`;
      const job = await db.nextVolunteerJob(user, device);
      if (job.status !== "job") throw new Error("expected a job");
      expect(
        await db.submitVolunteerResult(
          user,
          job.job.id,
          upload(domain, []),
          true,
        ),
      ).toEqual({ status: "pending" });
      expect(await balance(sql, user)).toBe(0);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("needs credibility, not just a second vote, to publish", () => {
    expect(credibilityFrom(0, 0)).toBeCloseTo(0.05);
    expect(credibilityFrom(10, 0)).toBeCloseTo(11 / 12);
    expect(credibilityFrom(2, 3)).toBe(0);
    // Two newcomers fall far short; a trusted collector plus one more passes.
    expect(combinedCredibility([0.05, 0.05])).toBeLessThan(0.95);
    expect(combinedCredibility([credibilityFrom(20, 0), 0.05])).toBeGreaterThan(
      0.95,
    );
  });

  it("keeps two newcomers' matching results waiting", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "newcomers." + randomUUID() + ".dd-test.dev";
      await sql`update scans set failure = null where domain like '%.dd-test.dev'`;
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, failure) values (${randomUUID()}, ${domain}, 'failed', 'blocked')`;
      const results: string[] = [];
      for (const label of ["new-a", "new-b"]) {
        const user = await insertTestUser(sql, label);
        const device = await db.createVolunteerDevice(
          user,
          randomBytes(32).toString("hex"),
        );
        const job = await db.nextVolunteerJob(
          user,
          device,
          undefined,
          () => 0.99,
        );
        if (job.status !== "job") throw new Error("expected a job");
        results.push(
          (await db.submitVolunteerResult(user, job.job.id, upload(domain, [])))
            .status,
        );
      }
      expect(results).toEqual(["pending", "pending"]);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("checks published reports, pays 5 and counts the confirmation", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "checked." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      const outside = ["cdn.dd-test.dev"];
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, report) values (${scanId}, ${domain},
        'completed', ${JSON.stringify(workerReport(scanId, domain, outside))}::text::jsonb)`;
      const user = await insertTestUser(sql, "checker");
      const job = await db.nextVolunteerJob(
        user,
        undefined,
        undefined,
        () => 0.99,
      );
      expect(job).toMatchObject({
        status: "job",
        job: { domain, kind: "verify" },
      });
      if (job.status !== "job") throw new Error("expected a job");
      expect(
        await db.submitVolunteerResult(
          user,
          job.job.id,
          upload(domain, outside),
        ),
      ).toEqual({ status: "accepted" });
      expect(await balance(sql, user)).toBe(5);
      expect(await db.communityChecks(scanId)).toBe(1);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("opens a dispute when a re-check disagrees with a visitor-published report", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "rechecked." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, requested_at, report) values (${scanId}, ${domain},
        'completed', now() - interval '10 days',
        ${JSON.stringify({ ...workerReport(scanId, domain, ["cdn.dd-test.dev"]), collectedBy: "visitor_browser" })}::text::jsonb)`;
      const user = await insertTestUser(sql, "rechecker");
      const job = await db.nextVolunteerJob(
        user,
        undefined,
        undefined,
        () => 0.99,
      );
      expect(job).toMatchObject({
        status: "job",
        job: { domain, kind: "recheck" },
      });
      if (job.status !== "job") throw new Error("expected a job");
      expect(
        await db.submitVolunteerResult(
          user,
          job.job.id,
          upload(domain, ["other.dd-test.dev", "more.dd-test.dev"]),
        ),
      ).toEqual({ status: "disagreed" });
      const [dispute] = await sql`select reason from report_disputes
        where scan_id = ${scanId} and resolved_at is null`;
      expect(dispute?.reason).toMatch(/re-check/);
      expect((await db.moderationQueue()).disputes).toEqual(
        expect.arrayContaining([expect.objectContaining({ scanId })]),
      );
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("holds a flag's stake and pays it back with a reward when upheld", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "flagged." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, report) values (${scanId}, ${domain},
        'completed', ${JSON.stringify(workerReport(scanId, domain, []))}::text::jsonb)`;
      const reporters: string[] = [];
      for (const label of ["flag-a", "flag-b", "flag-c"])
        reporters.push(await insertTestUser(sql, label));
      // Every reporter needs the full stake to report.
      for (const userId of reporters)
        await sql.begin((tx) =>
          applyReportPoints(tx, {
            userId,
            delta: 40,
            operation: "test_grant",
            referenceId: randomUUID(),
          }),
        );
      expect(
        await db.flagReport(
          reporters[0],
          scanId,
          "score_wrong",
          "Looks off",
          true,
        ),
      ).toEqual({ status: "flagged", stake: 25 });
      expect(await balance(sql, reporters[0])).toBe(15);
      expect(
        await db.flagReport(reporters[0], scanId, "other", null, true),
      ).toEqual({ status: "duplicate" });
      for (const reporter of reporters.slice(1))
        await db.flagReport(
          reporter,
          scanId,
          "behaves_differently",
          null,
          true,
        );
      // Three independent flags put the report in the moderation queue.
      const [dispute] = await sql`select 1 from report_disputes
        where scan_id = ${scanId} and resolved_at is null`;
      expect(dispute).toBeTruthy();
      const moderator = await insertTestUser(sql, "moderator");
      const [flag] = await sql<{ id: string }[]>`
        select id from report_flags where scan_id = ${scanId} and user_id = ${reporters[0]}`;
      expect(await db.decideFlag(moderator, flag.id, true)).toBe(true);
      expect(await balance(sql, reporters[0])).toBe(15 + 25 + 25);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("refuses a report without the full stake, except from moderators", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "stake." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, report) values (${scanId}, ${domain},
        'completed', ${JSON.stringify(workerReport(scanId, domain, []))}::text::jsonb)`;
      const poor = await insertTestUser(sql, "poor-reporter");
      await sql.begin((tx) =>
        applyReportPoints(tx, {
          userId: poor,
          delta: 10,
          operation: "test_grant",
          referenceId: randomUUID(),
        }),
      );
      expect(await db.flagReport(poor, scanId, "other", "Odd", true)).toEqual({
        status: "insufficient",
        stake: 25,
      });
      // Nothing was kept or taken.
      expect(await balance(sql, poor)).toBe(10);
      const [left] = await sql`select 1 from report_flags
        where scan_id = ${scanId} and user_id = ${poor}`;
      expect(left).toBeUndefined();
      const moderator = await insertTestUser(sql, "stake-moderator");
      await sql`insert into account_roles(user_id, role) values (${moderator}, 'moderator')`;
      expect(
        await db.flagReport(moderator, scanId, "score_wrong", null, true),
      ).toEqual({ status: "flagged", stake: 0 });
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });

  it("bans with backtracking and keeps the moderation log chained", async () => {
    const db = connect(url!);
    const sql = postgres(url!);
    try {
      const domain = "banned." + randomUUID() + ".dd-test.dev";
      const scanId = randomUUID();
      const cheater = await insertTestUser(sql, "cheater");
      const moderator = await insertTestUser(sql, "banning-moderator");
      await sql`insert into domains(name) values (${domain})`;
      await sql`insert into scans(id, domain, state, report) values (${scanId}, ${domain},
        'completed', ${JSON.stringify(workerReport(scanId, domain, []))}::text::jsonb)`;
      const uploadId = randomUUID();
      await sql`insert into browser_scan_uploads(id, domain, user_id, payload, facts, scan_id)
        values (${uploadId}, ${domain}, ${cheater}, '{}'::jsonb, '{}'::jsonb, ${scanId})`;
      await sql.begin((tx) =>
        applyReportPoints(tx, {
          userId: cheater,
          delta: 25,
          operation: "volunteer_scan",
          referenceId: uploadId,
        }),
      );
      expect(
        await db.ban(moderator, { userId: cheater }, "Forged results"),
      ).toBe(1);
      expect(await balance(sql, cheater)).toBe(0);
      const [kept] =
        await sql`select ignored from browser_scan_uploads where id = ${uploadId}`;
      expect(kept.ignored).toBe(true);
      const [dispute] =
        await sql`select reason from report_disputes where scan_id = ${scanId}`;
      expect(dispute.reason).toMatch(/banned/);
      expect(await db.nextVolunteerJob(cheater)).toEqual({ status: "none" });
      // Each entry's hash covers the previous one.
      const log = await sql<{ previous_hash: string; hash: string }[]>`
        select previous_hash, hash from moderation_log order by seq`;
      for (let index = 1; index < log.length; index++)
        expect(log[index].previous_hash).toBe(log[index - 1].hash);
    } finally {
      await Promise.all([db.close(), sql.end()]);
    }
  });
});
