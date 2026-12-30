import { randomBytes, randomUUID } from "node:crypto";
import postgres from "postgres";
import { expect, it } from "vitest";
import { connect } from "./index";

const url = process.env.DATADEAL_TEST_DATABASE_URL;
it.skipIf(!url)(
  "lets one watched ad pay for one scan in the same browser and returns it when the scan fails",
  async () => {
    const sql = postgres(url!),
      db = connect(url!);
    const host = "guest-" + randomUUID() + ".example.org",
      browser = randomBytes(32).toString("hex"),
      other = randomBytes(32).toString("hex"),
      hash = randomBytes(32).toString("hex");
    const jobs = async () =>
      (await sql`select s.id from scans s where s.domain=${host}`).length;
    try {
      const reserved = await db.reserveGuestScan(host, browser, null, null);
      if (reserved.code !== "reserved") throw Error(reserved.code);
      // Checking the queue leaves no scan behind.
      expect(await jobs()).toBe(0);
      expect(await db.hasGuestScan(host, browser)).toBe(false);
      expect(await db.redeemGuestScan(host, browser, null, null)).toEqual({
        code: "no_ticket",
      });

      expect(
        await db.settleVerifiedOffer(reserved.id, randomUUID(), () => hash),
      ).toBe("settled");
      expect(await db.hasGuestScan(host, browser)).toBe(true);
      expect(await db.hasGuestScan(host, other)).toBe(false);
      expect(await db.hasGuestScan("x" + host, browser)).toBe(false);

      // Simultaneous requests spend the ticket once.
      const tries = await Promise.all(
        [1, 2, 3].map(() => db.redeemGuestScan(host, browser, null, null)),
      );
      expect(tries.map((row) => row.code).sort()).toEqual([
        "accepted",
        "no_ticket",
        "no_ticket",
      ]);
      expect(await jobs()).toBe(1);
      expect(await db.hasGuestScan(host, browser)).toBe(false);
      // No ad is offered while the scan could not be queued anyway.
      expect(await db.reserveGuestScan(host, other, null, null)).toMatchObject({
        code: "scan_in_progress",
      });

      const scanId = tries.find((row) => row.code === "accepted")!;
      if (!("id" in scanId)) throw Error("No scan");
      // The worker gives up after three attempts.
      await sql`update scan_jobs set attempts=3,boosted=true,lease_until=null where scan_id=${scanId.id}`;
      await db.claim();
      expect(await db.hasGuestScan(host, browser)).toBe(true);

      // A refused request keeps the ticket.
      expect(await db.redeemGuestScan(host, browser, null, null)).toMatchObject(
        { code: "domain_cooldown" },
      );
      expect(await db.hasGuestScan(host, browser)).toBe(true);
      await sql`update report_reward_offers set completed_at=now()-interval '25 hours' where id=${reserved.id}`;
      expect(await db.hasGuestScan(host, browser)).toBe(false);
      await sql`update report_reward_offers set completed_at=now()-interval '3 days' where id=${reserved.id}`;
      await db.pruneExpiredPrivateData();
      expect(await db.reservedReportOffer(reserved.id)).toBe(false);
    } finally {
      await sql`delete from scan_jobs where scan_id in (select id from scans where domain=${host})`;
      await Promise.all([db.close(), sql.end()]);
    }
  },
);
