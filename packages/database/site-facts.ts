import type { Sql } from "postgres";
import {
  isEuropean,
  scanReport,
  type ScanReport,
  companySlug,
  siteConnections,
  type ConnectionPurpose,
  type SiteCategory,
} from "@datadeal/contracts";
import { bannerChecks, evaluateHeadline } from "@datadeal/scoring";
import { createHash } from "node:crypto";
import { companyCountry } from "./company-country";
import { domainOwners, type OwnershipFacts } from "./domain-owners";

/** One domain's ownership facts as read by @datadeal/scanner/ownership. */
export type DomainOwnershipRow = OwnershipFacts & { host: string | null };

/**
 * Country-code domains that are mostly used as generic names (.io, .ai, …),
 * so they say nothing about where a site belongs.
 */
const genericCountryDomains = new Set([
  "io",
  "ai",
  "co",
  "me",
  "tv",
  "so",
  "ly",
  "fm",
  "gg",
  "cc",
  "ws",
  "to",
  "sh",
  "ac",
  "app",
  "dev",
  "is",
  "it",
  "am",
  "la",
  "nu",
  "gl",
  "vc",
]);

type Scenario = "default" | "rejected" | "accepted";

/**
 * Bump when the way facts or tags are derived changes: every site is then
 * rebuilt on the next refresh, not only those with a new scan.
 */
export const siteFactsVersion = 11;

/** A cookie a site's visits left behind: its name and terms, never its value. */
export type SiteCookie = {
  name: string;
  /** The other site it belongs to; missing for the site's own. */
  site?: string;
  /** How long it was set to stay; missing when the scan didn't record it. */
  lifetime?:
    "session" | "within_day" | "within_month" | "within_year" | "over_year";
  /** It was there before the visitor chose anything. */
  before: boolean;
};

/** The figures and tags of one site, from its latest published scan. */
export type SiteFacts = {
  score: number | null;
  grade: string;
  tld: string;
  /**
   * The site's country: where the company is based per its imprint or
   * privacy policy, otherwise its country domain (.de).
   */
  country: string | null;
  countrySource: "imprint" | "policy" | "domain" | null;
  /** The record the company country was read from. */
  countryEvidenceId?: string;
  hostingCountry: string | null;
  cookies: Partial<Record<Scenario, number>>;
  /** Each cookie by name; null when the scan kept no inventory. */
  cookieNames: SiteCookie[] | null;
  outside: Partial<Record<Scenario, number>>;
  tracksBeforeChoice: boolean;
  outsideEu: boolean;
  fingerprinting: boolean;
  banner: "fair" | "nudge" | "other" | null;
  /** What kind of site it is, as the analyst read it. */
  category: SiteCategory | null;
  /** Outside sites seen in its visits. */
  providers: string[];
  /** Every outside connection, seen or named in the policy, by company. */
  connections: {
    domain: string;
    observed: boolean;
    declared: boolean;
    /**
     * The company behind it: the owner its certificate or redirect shows
     * (see domain-owners), else the analyst's company.
     */
    company: string | null;
    /** The company as its tag value ("google"), to filter connections. */
    companyTag: string | null;
    /** The analyst's company alone, which names the ownership groups. */
    vendorCompany: string | null;
    /** Hosts the browser requested there, to read its certificate from. */
    hosts: string[];
    purpose: ConnectionPurpose;
  }[];
  /** The analyst's vendor names, to rebuild when their company changes. */
  vendors: string[];
  tags: string[];
};

/**
 * Tags are namespaced, lower-case strings: `country:de`, `provider:hotjar.com`,
 * `uses:fingerprinting`. A site matches a filter when it carries every tag.
 */
/**
 * The company behind a vendor name: from the grouping the analyst made
 * ("Google Tag Manager" → "Google"), else the name without its product in
 * brackets ("Google (DoubleClick)" → "Google").
 */
export function vendorCompany(
  vendor: string,
  companies: ReadonlyMap<string, string>,
) {
  return (
    companies.get(vendor) ??
    (vendor.replace(/\s*\(.*\)\s*$/, "").trim() || vendor)
  );
}

export function siteFacts(
  report: ScanReport,
  companies: ReadonlyMap<string, string> = new Map(),
  owners: ReadonlyMap<string, string> = new Map(),
): SiteFacts {
  const { rating } = evaluateHeadline(report);
  const tld = report.domain.split(".").at(-1)!.toLowerCase();
  // .uk is the one country domain that differs from its ISO code (GB).
  const domainCountry =
    tld === "uk"
      ? "gb"
      : tld.length === 2 && !genericCountryDomains.has(tld)
        ? tld
        : null;
  const company = companyCountry(report);
  const country = company ? company.country.toLowerCase() : domainCountry;
  const countrySource = company
    ? company.source
    : domainCountry
      ? ("domain" as const)
      : null;
  const hosting = report.evidence.find(
    (source) => source.observation?.type === "hosting",
  )?.observation as
    { host?: { country: string }; networkCountry?: string } | undefined;
  const hostingCountry =
    (hosting?.host?.country || hosting?.networkCountry || "").toLowerCase() ||
    null;

  const cookies: SiteFacts["cookies"] = {};
  const outside: SiteFacts["outside"] = {};
  for (const source of report.evidence) {
    const observation = source.observation;
    if (observation?.type !== "browser_consent_counts") continue;
    const scenario = source.consentScenario as Scenario | undefined;
    if (!scenario || cookies[scenario] !== undefined) continue;
    cookies[scenario] = observation.cookies;
    outside[scenario] = observation.externalDomains.length;
  }
  const cookieNames =
    report.storageInventory?.storage
      .filter((item) => item.mechanism === "cookie")
      .map((item): SiteCookie => ({
        name: item.name,
        ...(item.scope === "outside_site" && item.site && { site: item.site }),
        ...(item.lifetime === "session"
          ? { lifetime: "session" as const }
          : item.expiry && { lifetime: item.expiry }),
        before: item.phases.includes("before_choice"),
      })) ?? null;
  const connections = siteConnections(report).map(
    ({ domain, observed, declared, purpose, vendor, hosts }) => {
      const analysed = vendor ? vendorCompany(vendor, companies) : null;
      const company = owners.get(domain) ?? analysed;
      // The evidence ids stay in the report; the facts keep what insights use.
      return {
        domain,
        observed,
        declared,
        purpose,
        company,
        companyTag: company ? companySlug(company) || null : null,
        vendorCompany: analysed,
        hosts,
      };
    },
  );
  const observed = connections.filter((connection) => connection.observed);
  const providers = observed.map((connection) => connection.domain);
  const vendors = [
    ...new Set(
      siteConnections(report).flatMap(({ vendor }) => (vendor ? [vendor] : [])),
    ),
  ].sort();

  const costs = rating.inventoryAssessment?.costs ?? [];
  const tracksBeforeChoice = costs.some((cost) => cost.consentPenalty);
  const outsideEu =
    costs.some((cost) => cost.outsideEu) ||
    Boolean(hostingCountry && !isEuropean(hostingCountry.toUpperCase()));
  const fingerprinting = report.evidence.some(
    (source) =>
      source.observation?.type === "browser_fingerprinting" &&
      source.observation.techniques.length > 0,
  );
  const checks = bannerChecks(report);
  const banner = !checks
    ? null
    : checks.some((check) => check.id === "fair_banner")
      ? "fair"
      : checks.some(
            (check) => check.id === "equal_look" && check.status === "fail",
          )
        ? "nudge"
        : "other";

  const tags = new Set<string>([
    "grade:" + rating.grade.toLowerCase(),
    "tld:" + tld,
  ]);
  if (country) tags.add("country:" + country);
  if (hostingCountry) tags.add("hosting:" + hostingCountry);
  if (tracksBeforeChoice) tags.add("tracks:before-choice");
  if (outsideEu) tags.add("data:outside-eu");
  if (fingerprinting) tags.add("uses:fingerprinting");
  if (banner) tags.add("banner:" + banner);
  const category = report.siteCategory?.category ?? null;
  if (category) tags.add("category:" + category);
  for (const connection of observed) {
    tags.add("provider:" + connection.domain);
    if (connection.companyTag) tags.add("company:" + connection.companyTag);
    if (connection.purpose !== "unknown")
      tags.add("purpose:" + connection.purpose);
  }

  return {
    score: rating.score,
    grade: rating.grade,
    tld,
    country,
    countrySource,
    ...(company && { countryEvidenceId: company.evidenceId }),
    hostingCountry,
    cookies,
    cookieNames,
    outside,
    tracksBeforeChoice,
    outsideEu,
    fingerprinting,
    banner,
    category,
    providers: [...providers].sort(),
    connections,
    vendors,
    tags: [...tags].sort(),
  };
}

const tagPattern = /^[a-z]+:[a-z0-9.-]{1,120}$/;
/** Tags from a query string, cleaned: unknown shapes are dropped. */
export function parseTags(values: readonly string[]) {
  return [
    ...new Set(
      values
        .map((value) => value.trim().toLowerCase())
        .filter((value) => tagPattern.test(value)),
    ),
  ].slice(0, 6);
}

/**
 * The connection filters among a group's tags: purpose, company and
 * service each narrow which connections count, not only which sites.
 */
export function connectionFilter(tags: readonly string[]) {
  const values = (kind: string) =>
    tags
      .filter((tag) => tag.startsWith(kind + ":"))
      .map((tag) => tag.slice(kind.length + 1));
  return {
    purposes: values("purpose"),
    companies: values("company"),
    providers: values("provider"),
  };
}

/** Whether a connection passes a group's connection filters. */
export function matchesConnection(
  connection: Pick<
    SiteFacts["connections"][number],
    "observed" | "purpose" | "companyTag" | "domain"
  >,
  filter: ReturnType<typeof connectionFilter>,
) {
  return (
    filter.purposes.every((purpose) => connection.purpose === purpose) &&
    filter.companies.every((company) => connection.companyTag === company) &&
    filter.providers.every((provider) => connection.domain === provider)
  );
}

/**
 * A text[] parameter. Typed explicitly: until postgres.js has loaded the
 * server's array types, which happens after the first query on a
 * connection, an untyped string array is sent as a plain string.
 */
const textArray = (sql: Sql, values: readonly string[]) =>
  sql.array([...values], 1009);

/** Below this many sites, a group's figures say more about the sample than the group. */
export const insightMinimum = 30;

export function insightStorage(sql: Sql) {
  const vendorCompanies = async () => {
    const rows = await sql<{ vendor: string; company: string }[]>`
      select vendor, company from vendor_companies`;
    return new Map(rows.map((row) => [row.vendor, row.company]));
  };
  /**
   * Domain → owner from the stored ownership facts, named by the analyst's
   * companies in the current facts, and a stamp that changes with it.
   */
  const ownersNow = async (db: Sql) => {
    const facts = await db<OwnershipFacts[]>`
      select domain, certificate_org as "certificateOrg",
        certificate_domains as "certificateDomains",
        certificate_domain_count as "certificateDomainCount",
        redirect_domain as "redirectDomain"
      from domain_ownership`;
    const rows = await db<{ domain: string; company: string; sites: number }[]>`
      select c->>'domain' as domain, c->>'vendorCompany' as company,
        count(*)::int as sites
      from site_facts, jsonb_array_elements(facts->'connections') c
      where c->>'vendorCompany' is not null
      group by 1, 2`;
    const votes = new Map<string, Map<string, number>>();
    for (const row of rows)
      votes.set(
        row.domain,
        (votes.get(row.domain) ?? new Map()).set(row.company, row.sites),
      );
    const owners = domainOwners(facts, votes);
    const stamp = createHash("sha256")
      .update(
        JSON.stringify([...owners].sort(([a], [b]) => a.localeCompare(b))),
      )
      .digest("hex")
      .slice(0, 16);
    return { owners, stamp };
  };
  return {
    /**
     * Bring site_facts up to date: rebuild the row of every site whose latest
     * published scan changed, and drop sites without one. Safe to call often.
     */
    /** The company behind each vendor name, as grouped so far. */
    vendorCompanies,

    /** Vendor names in the published facts that have no company yet. */
    async ungroupedVendors(limit = 200) {
      const rows = await sql<{ vendor: string }[]>`
        select distinct v as vendor
        from site_facts, jsonb_array_elements_text(facts->'vendors') v
        where not exists (select 1 from vendor_companies c where c.vendor = v)
        order by 1 limit ${limit}`;
      return rows.map((row) => row.vendor);
    },

    /**
     * Stores the company behind vendor names and drops the facts of the
     * sites that name them, so the next refresh tags them by company.
     */
    async setVendorCompanies(companies: Map<string, string>, model: string) {
      if (!companies.size) return;
      const vendors = [...companies.keys()];
      await sql.begin(async (tx) => {
        for (const [vendor, company] of companies)
          await tx`
            insert into vendor_companies (vendor, company, model)
            values (${vendor}, ${company}, ${model})
            on conflict (vendor) do update set company = excluded.company,
              model = excluded.model, created_at = now()`;
        await tx`
          delete from site_facts
          where facts->'vendors' ?| ${textArray(tx as unknown as Sql, vendors)}::text[]`;
      });
    },

    /**
     * Outside domains the sites load whose ownership facts are missing or
     * older than 30 days, most used first, with hosts requested there.
     */
    async unreadOwnership(limit = 40) {
      return sql<{ domain: string; hosts: string[] }[]>`
        select c->>'domain' as domain,
          (array_agg(distinct h) filter (where h is not null))[1:5] as hosts
        from site_facts, jsonb_array_elements(facts->'connections') c
          left join lateral jsonb_array_elements_text(coalesce(c->'hosts', '[]')) h on true
        where (c->>'observed')::boolean
          and not exists (select 1 from domain_ownership o
            where o.domain = c->>'domain' and o.checked_at > now() - interval '30 days')
        group by 1
        order by count(distinct site_facts.domain) desc, 1
        limit ${limit}`;
    },

    /** Stores what domains' certificates and redirects say about their owner. */
    async setDomainOwnership(facts: readonly DomainOwnershipRow[]) {
      for (const fact of facts)
        await sql`
          insert into domain_ownership (domain, host, certificate_org,
            certificate_domains, certificate_domain_count, redirect_domain)
          values (${fact.domain}, ${fact.host}, ${fact.certificateOrg},
            ${textArray(sql, fact.certificateDomains)}::text[],
            ${fact.certificateDomainCount}, ${fact.redirectDomain})
          on conflict (domain) do update set host = excluded.host,
            certificate_org = excluded.certificate_org,
            certificate_domains = excluded.certificate_domains,
            certificate_domain_count = excluded.certificate_domain_count,
            redirect_domain = excluded.redirect_domain, checked_at = now()`;
    },

    async refreshSiteFacts() {
      const companies = await vendorCompanies();
      return sql.begin(async (tx) => {
        const [{ locked }] = await tx<{ locked: boolean }[]>`
          select pg_try_advisory_xact_lock(hashtextextended('site-facts', 0)) as locked`;
        if (!locked) return 0;
        // The analyst's companies in the rebuilt facts name the ownership
        // groups, so a rebuild can rename a group: go round once more then.
        let rebuilt = 0;
        let { owners, stamp } = await ownersNow(tx as unknown as Sql);
        for (let pass = 0; pass < 2; pass++) {
          const stale = await tx<
            {
              domain: string;
              id: string;
              requested_at: Date;
              report: unknown;
            }[]
          >`
            with latest as (
              select distinct on (domain) domain, id, requested_at, report
              from scans
              where report->'demo' = 'false'::jsonb
                and state in ('completed', 'partially_completed')
                and domain !~ '(^|\\.)(example\\.(com|org|net)|test|invalid|localhost|example)$'
              order by domain, requested_at desc, id desc
            )
            select l.domain, l.id, l.requested_at, l.report from latest l
            left join site_facts f on f.domain = l.domain
            where f.scan_id is distinct from l.id
              or (f.facts->>'version')::int is distinct from ${siteFactsVersion}
              or f.facts->>'owners' is distinct from ${stamp}
            limit 500`;
          for (const row of stale) {
            const parsed = scanReport.safeParse(row.report);
            if (!parsed.success) continue;
            const facts = siteFacts(parsed.data, companies, owners);
            const { tags, ...rest } = facts;
            await tx`
              insert into site_facts (domain, scan_id, scanned_at, score, grade, facts, tags)
              values (${row.domain}, ${row.id}, ${row.requested_at}, ${facts.score},
                ${facts.grade}, ${JSON.stringify({ ...rest, version: siteFactsVersion, owners: stamp })}::text::jsonb, ${tx.array(tags)})
              on conflict (domain) do update set scan_id = excluded.scan_id,
                scanned_at = excluded.scanned_at, score = excluded.score,
                grade = excluded.grade, facts = excluded.facts, tags = excluded.tags,
                updated_at = now()`;
          }
          rebuilt += stale.length;
          if (!stale.length) break;
          const next = await ownersNow(tx as unknown as Sql);
          if (next.stamp === stamp) break;
          ({ owners, stamp } = next);
        }
        await tx`
          delete from site_facts f where not exists (
            select 1 from scans s where s.domain = f.domain
              and s.report->'demo' = 'false'::jsonb
              and s.state in ('completed', 'partially_completed'))`;
        return rebuilt;
      });
    },

    /** When the facts were last rebuilt, to decide whether a refresh is due. */
    async siteFactsUpdatedAt() {
      const [row] = await sql<{ at: Date | null }[]>`
        select max(updated_at) as at from site_facts`;
      // The driver may hand back the timestamp as text.
      return row?.at ? new Date(row.at) : null;
    },

    /** The cookies of every site whose latest scan kept an inventory. */
    async siteCookies() {
      return sql<{ domain: string; cookies: SiteCookie[] }[]>`
        select domain, facts->'cookieNames' as cookies from site_facts
        where jsonb_typeof(facts->'cookieNames') = 'array'
        order by domain`;
    },

    /**
     * Per country, for the sites carrying all `tags`: how many are based
     * there (imprint, policy or country domain) and how many are hosted
     * there. Codes are upper case.
     */
    async insightCountries(tags: readonly string[]) {
      const filter = textArray(sql, tags);
      return sql<{ country: string; hosted: number; based: number }[]>`
        with picked as (select facts from site_facts where tags @> ${filter}::text[]),
        hosted as (
          select upper(facts->>'hostingCountry') as country, count(*)::int as n
          from picked where facts->>'hostingCountry' is not null group by 1),
        domains as (
          select upper(facts->>'country') as country, count(*)::int as n
          from picked where facts->>'country' is not null group by 1)
        select coalesce(h.country, d.country) as country,
          coalesce(h.n, 0) as hosted, coalesce(d.n, 0) as based
        from hosted h full join domains d on d.country = h.country
        order by based desc, hosted desc`;
    },

    /** The latest published reports that have no site type yet. */
    async uncategorizedReports(limit = 500) {
      const rows = await sql<{ report: unknown }[]>`
        select s.report from site_facts f join scans s on s.id = f.scan_id
        where s.report->'siteCategory' is null
        order by f.domain limit ${limit}`;
      return rows.map((row) => scanReport.parse(row.report));
    },

    /**
     * Adds a site type to a published scan, read later from its existing
     * evidence. It never enters the score. The site's facts are dropped so
     * the next refresh rebuilds them with the new tag.
     */
    async setSiteCategory(
      scanId: string,
      category: NonNullable<ScanReport["siteCategory"]>,
    ) {
      await sql.begin(async (tx) => {
        await tx`
          update scans set report = jsonb_set(report, '{siteCategory}', ${JSON.stringify(category)}::text::jsonb)
          where id = ${scanId} and report is not null`;
        await tx`delete from site_facts where scan_id = ${scanId}`;
      });
    },

    /**
     * The drill-down table for the sites carrying all `tags`: for every
     * value of every dimension, how many sites have it, their median score
     * and how many of the rated ones track before the visitor chooses.
     *
     * Site type, country and hosting describe sites. Purpose, company and
     * service describe connections, so choosing one narrows the connections
     * too: after "Advertising", the companies are the ones used for
     * advertising, not every company those sites happen to load.
     */
    async insightBreakdown(tags: readonly string[]) {
      const filter = textArray(sql, tags);
      const { purposes, companies, providers } = connectionFilter(tags);
      return sql<
        {
          tag: string;
          sites: number;
          rated: number;
          median: number | null;
          tracks: number;
        }[]
      >`
        with picked as (
          select domain, score, (facts->>'tracksBeforeChoice')::boolean as tracks,
            tags, facts->'connections' as connections
          from site_facts where tags @> ${filter}::text[]),
        site_values as (
          select domain, score, tracks, tag from picked, unnest(tags) as tag
          where split_part(tag, ':', 1) in ('category', 'country', 'hosting')),
        matching as (
          select p.domain, p.score, p.tracks, c from picked p,
            jsonb_array_elements(coalesce(p.connections, '[]')) c
          where (c->>'observed')::boolean
            and c->>'purpose' = all(${textArray(sql, purposes)}::text[])
            and coalesce(c->>'companyTag', '') = all(${textArray(sql, companies)}::text[])
            and c->>'domain' = all(${textArray(sql, providers)}::text[])),
        connection_values as (
          select distinct domain, score, tracks, tag from matching,
            lateral (values
              (case when c->>'purpose' <> 'unknown' then 'purpose:' || (c->>'purpose') end),
              ('company:' || (c->>'companyTag')),
              ('provider:' || (c->>'domain'))) as v(tag)
          where tag is not null),
        all_values as (
          select * from site_values union all select * from connection_values)
        select tag, count(*)::int as sites,
          count(score)::int as rated,
          (percentile_cont(0.5) within group (order by score))::int as median,
          count(score) filter (where tracks)::int as tracks
        from all_values
        where not (tag = any(${filter}::text[]))
        group by tag order by sites desc, tag limit 1200`;
    },

    /**
     * The sites carrying all `tags` with the outside services each loads,
     * for drawing how they connect. The best-connected sites first.
     */
    async siteNetwork(tags: readonly string[], limit = 150) {
      const filter = textArray(sql, tags);
      const rows = await sql<
        {
          domain: string;
          score: number | null;
          grade: string;
          category: string | null;
          connections: SiteFacts["connections"] | null;
          total: number;
        }[]
      >`
        select domain, score, grade, facts->>'category' as category,
          facts->'connections' as connections,
          count(*) over ()::int as total
        from site_facts where tags @> ${filter}::text[]
        order by jsonb_array_length(coalesce(facts->'connections', '[]')) desc, domain
        limit ${limit}`;
      return {
        sites: rows.map(({ total: _, connections, ...site }) => ({
          ...site,
          connections: connections ?? [],
        })),
        total: rows[0]?.total ?? 0,
      };
    },

    /**
     * Everything the insights page shows for the sites carrying all `tags`:
     * how many, their scores and shares, the most common other tags, and the
     * sites themselves. Tracking before the choice is read from the rating, so
     * `tracks` counts rated sites and is a share of `rated`, not of `sites`.
     */
    async insights(tags: readonly string[]) {
      const filter = textArray(sql, tags);
      const [summary] = await sql<
        {
          sites: number;
          rated: number;
          average: number | null;
          median: number | null;
          tracks: number;
          outside_eu: number;
          fingerprinting: number;
          with_banner: number;
          fair_banner: number;
          cookies_accepted: number | null;
          cookies_default: number | null;
        }[]
      >`
        select count(*)::int as sites,
          count(score)::int as rated,
          round(avg(score))::int as average,
          (percentile_cont(0.5) within group (order by score))::int as median,
          count(score) filter (where (facts->>'tracksBeforeChoice')::boolean)::int as tracks,
          count(*) filter (where (facts->>'outsideEu')::boolean)::int as outside_eu,
          count(*) filter (where (facts->>'fingerprinting')::boolean)::int as fingerprinting,
          count(*) filter (where facts->>'banner' is not null)::int as with_banner,
          count(*) filter (where facts->>'banner' = 'fair')::int as fair_banner,
          (percentile_cont(0.5) within group (order by (facts->'cookies'->>'accepted')::int))::int as cookies_accepted,
          (percentile_cont(0.5) within group (order by (facts->'cookies'->>'default')::int))::int as cookies_default
        from site_facts where tags @> ${filter}::text[]`;
      const grades = await sql<{ grade: string; sites: number }[]>`
        select grade, count(*)::int as sites from site_facts
        where tags @> ${filter}::text[] group by grade`;
      const histogram = await sql<{ bucket: number; sites: number }[]>`
        select least(width_bucket(score, 0, 100, 10), 10) as bucket, count(*)::int as sites
        from site_facts where tags @> ${filter}::text[] and score is not null
        group by 1 order by 1`;
      const facets = await sql<{ tag: string; sites: number }[]>`
        select tag, count(*)::int as sites
        from site_facts, unnest(tags) as tag
        where tags @> ${filter}::text[] and not (tag = any(${filter}::text[]))
          and split_part(tag, ':', 1) in ('provider', 'company', 'purpose', 'country', 'hosting', 'category', 'uses', 'tracks', 'data', 'banner', 'grade')
        group by tag order by sites desc, tag limit 60`;
      const sites = await sql<
        {
          domain: string;
          score: number | null;
          grade: string;
          scanned_at: Date;
          category: string | null;
          country: string | null;
        }[]
      >`
        select domain, score, grade, scanned_at,
          facts->>'category' as category, facts->>'country' as country
        from site_facts
        where tags @> ${filter}::text[]
        order by score desc nulls last, domain limit 200`;
      return { summary, grades, histogram, facets, sites };
    },
  };
}
