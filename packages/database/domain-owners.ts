import { onHostingPlatform } from "@datadeal/contracts";

/** The ownership facts read for one domain (see @datadeal/scanner/ownership). */
export type OwnershipFacts = {
  domain: string;
  certificateOrg: string | null;
  certificateDomains: readonly string[];
  /** How many other domains the certificate names in all. */
  certificateDomainCount: number;
  redirectDomain: string | null;
};

/**
 * A certificate naming this many other registrable domains may be a hosting
 * or CDN certificate shared by customers, and nothing on it tells the two
 * apart: neither its domains nor its organisation count. Some companies'
 * own certificates are that large too (Disney's go.com names 122, PayPal's
 * 92); they lose this evidence rather than risk joining strangers.
 */
export const massCertificate = 30;

const legalForm =
  /[\s,]+(inc|llc|ltd|limited|gmbh|ag|sa|sas|s\.a\.s|s\.a|bv|b\.v|nv|plc|corp|corporation|co|company|se|oy|ab|as|srl|spa|pty)\.?$/i;

/** "Meta Platforms, Inc." → "Meta Platforms". */
export function companyName(org: string) {
  let name = org.trim();
  for (let i = 0; i < 3 && legalForm.test(name); i++)
    name = name.replace(legalForm, "").trim();
  return name || org.trim();
}

/**
 * Groups domains that share a certificate, a validated certificate
 * organisation or a redirect, and names each group. Membership comes only
 * from those public facts; the name comes from the analyst's companies for
 * the group's domains (`votes`: domain → company → sites), the most used
 * first, else from the certificate organisation. Returns domain → company
 * for every domain in a group of two or more, or with a certificate
 * organisation.
 *
 * Three guards keep hosting out of it. A certificate only joins domains that
 * are both outside domains we read (Cloudflare's certificates all name
 * cloudflaressl.com). A mass certificate (see massCertificate) counts not at
 * all. A customer's name on a hosting platform (….cloudfront.net)
 * shows the platform's certificate, so only its redirect counts, and the
 * analyst's company for it ("Amazon", as its host) names a group only when
 * nothing else does.
 */
export function domainOwners(
  facts: readonly OwnershipFacts[],
  votes: ReadonlyMap<string, ReadonlyMap<string, number>>,
) {
  const parent = new Map<string, string>();
  const find = (domain: string): string => {
    let top = parent.get(domain) ?? domain;
    if (top === domain) return domain;
    top = find(top);
    parent.set(domain, top);
    return top;
  };
  const join = (a: string, b: string) => {
    const [x, y] = [find(a), find(b)];
    if (x !== y) parent.set(x < y ? y : x, x < y ? x : y);
  };
  const read = new Set(
    facts
      .map((fact) => fact.domain)
      .filter((domain) => !onHostingPlatform(domain)),
  );
  const own = facts.map((fact) =>
    read.has(fact.domain) && fact.certificateDomainCount < massCertificate
      ? fact
      : { ...fact, certificateOrg: null, certificateDomains: [] },
  );
  const byOrg = new Map<string, string>();
  for (const fact of own) {
    find(fact.domain);
    for (const other of fact.certificateDomains)
      if (read.has(other)) join(fact.domain, other);
    if (fact.redirectDomain) join(fact.domain, fact.redirectDomain);
    if (fact.certificateOrg) {
      const key = companyName(fact.certificateOrg).toLowerCase();
      const first = byOrg.get(key);
      if (first) join(fact.domain, first);
      else byOrg.set(key, fact.domain);
    }
  }

  const groups = new Map<string, Set<string>>();
  const domains = new Set([...parent.keys(), ...own.map((f) => f.domain)]);
  for (const domain of domains) {
    const top = find(domain);
    groups.set(top, (groups.get(top) ?? new Set()).add(domain));
  }
  const orgs = new Map(
    own.flatMap((fact) =>
      fact.certificateOrg
        ? [[fact.domain, companyName(fact.certificateOrg)] as const]
        : [],
    ),
  );

  const owners = new Map<string, string>();
  for (const members of groups.values()) {
    const named = [...members].filter((domain) => orgs.has(domain));
    if (members.size < 2 && !named.length) continue;
    const tallyOf = (domains: string[]) => {
      const tally = new Map<string, number>();
      for (const domain of domains)
        for (const [company, sites] of votes.get(domain) ?? [])
          tally.set(company, (tally.get(company) ?? 0) + sites);
      return tally;
    };
    const hosted = [...members].filter(onHostingPlatform);
    const tally = tallyOf([...members].filter((d) => !onHostingPlatform(d)));
    const hostedTally = tallyOf(hosted);
    const best = (counts: Map<string, number>) =>
      [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0]?.[0];
    const orgTally = new Map<string, number>();
    for (const domain of named) {
      const org = orgs.get(domain)!;
      orgTally.set(org, (orgTally.get(org) ?? 0) + 1);
    }
    const company = best(tally) ?? best(orgTally) ?? best(hostedTally);
    if (!company) continue;
    for (const domain of members) owners.set(domain, company);
  }
  return owners;
}
