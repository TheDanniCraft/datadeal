import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import postgres from "postgres";
import { connect } from "./index";

const url = process.env.DATADEAL_TEST_DATABASE_URL;

it.skipIf(!url)(
  "counts companies only from the connections the path chose",
  async () => {
    const sql = postgres(url!),
      db = connect(url!);
    // A tag of its own keeps other tests' sites out of the figures.
    const group = "test:" + randomUUID();
    const connection = (
      domain: string,
      companyTag: string,
      purpose: string,
    ) => ({
      domain,
      observed: true,
      declared: false,
      company: companyTag,
      companyTag,
      purpose,
    });
    const sites = [
      [
        connection("doubleclick.net", "google", "advertising"),
        connection("fonts.googleapis.com", "google", "needed"),
        connection("cloudflare.com", "cloudflare", "needed"),
      ],
      [connection("cloudflare.com", "cloudflare", "needed")],
    ];
    const domains: string[] = [];
    try {
      for (const connections of sites) {
        const id = randomUUID();
        const domain = id + ".example.com";
        domains.push(domain);
        const tags = [
          group,
          ...new Set(
            connections.flatMap((item) => [
              "company:" + item.companyTag,
              "purpose:" + item.purpose,
              "provider:" + item.domain,
            ]),
          ),
        ];
        await sql`insert into domains (name) values (${domain})`;
        await sql`insert into scans (id, domain, state) values (${id}, ${domain}, 'complete')`;
        await sql`
          insert into site_facts (domain, scan_id, scanned_at, score, grade, facts, tags)
          values (${domain}, ${id}, now(), 50, 'Mixed',
            ${JSON.stringify({ connections })}::text::jsonb,
            ${sql.array(tags, 1009)}::text[])`;
      }
      const companies = async (tags: string[]) =>
        (await db.insightBreakdown([group, ...tags]))
          .filter((row) => row.tag.startsWith("company:"))
          .map((row) => [row.tag, row.sites]);
      // Every connection: both companies.
      expect(await companies([])).toEqual([
        ["company:cloudflare", 2],
        ["company:google", 1],
      ]);
      // Only advertising connections: Cloudflare drops out, though the site
      // with Google advertising also loads Cloudflare.
      expect(await companies(["purpose:advertising"])).toEqual([
        ["company:google", 1],
      ]);
    } finally {
      await sql`delete from scans where domain = any(${sql.array(domains, 1009)}::text[])`;
      await sql`delete from domains where name = any(${sql.array(domains, 1009)}::text[])`;
      await sql.end();
      await db.close();
    }
  },
);
