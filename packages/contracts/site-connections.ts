import { getDomain } from "tldts";
import type { ScanReport } from "./index";
import { measuredContentVisits } from "./content-page";

export type ConnectionPurpose =
  "advertising" | "analytics" | "needed" | "unknown";

/** One outside site the scanned site connects to, and how we know. */
export type SiteConnection = {
  /** Registrable domain: doubleclick.net, morgen.so. */
  domain: string;
  /** The browser saw a request to it on the homepage or a content page. */
  observed: boolean;
  /** The privacy policy names it as a recipient. */
  declared: boolean;
  /** The browser visits that saw it: homepage and content pages. */
  observedEvidenceIds: string[];
  /** The policy sections that name it. */
  declaredEvidenceIds: string[];
  /** The hosts the browser requested there (s0.2mdn.net), at most five. */
  hosts: string[];
  /** The company behind it, as the inventory analyst named it. */
  vendor: string | null;
  purpose: ConnectionPurpose;
};

/** "Google Tag Manager" → "google-tag-manager", fit for a tag. */
export function companySlug(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
const purposeGroup: Record<string, ConnectionPurpose> = {
  advertising: "advertising",
  personalization: "advertising",
  social: "advertising",
  analytics: "analytics",
  essential: "needed",
  security: "needed",
  consent: "needed",
  preferences: "needed",
  support: "needed",
};
/** When a domain has several classifications, the most telling wins. */
const purposeRank: ConnectionPurpose[] = [
  "advertising",
  "analytics",
  "needed",
  "unknown",
];

/** A host's registrable domain: www.morgen.so → morgen.so. */
export const registrableDomain = (host: string) =>
  (getDomain(host, { allowPrivateDomains: true }) ?? host)
    .toLowerCase()
    .replace(/^www\./, "");

/**
 * A customer's own name on a hosting platform (d3e5….cloudfront.net,
 * pinpoll.blob.core.windows.net): the public suffix list's private section
 * makes it a domain of its own, but its certificate is the platform's.
 */
export const onHostingPlatform = (domain: string) =>
  (getDomain(domain) ?? domain) !== domain;

/**
 * The hosting platform a customer's name runs on, from the public suffix
 * list: cloudfront.net for d3e5….cloudfront.net, amazonaws.com for a bucket
 * on s3.amazonaws.com. Null for a domain of its own.
 */
export const hostingPlatform = (domain: string) =>
  onHostingPlatform(domain) ? (getDomain(domain) ?? null) : null;

/**
 * Every outside site a scanned site connects to. The single source for the
 * report's data-flow graph, its connections API and the insights network:
 * - requests seen in measured homepage visits,
 * - requests seen in measured visits to sampled content pages,
 * - recipients the privacy policy names.
 * Own subdomains (a self-hosted analytics instance, say) are not outside
 * connections; the report shows those separately.
 */
export function siteConnections(report: ScanReport): SiteConnection[] {
  const own = registrableDomain(report.domain);
  const found = new Map<string, SiteConnection>();
  const add = (
    host: string,
    how: "observed" | "declared",
    evidenceId: string,
  ) => {
    const domain = registrableDomain(host);
    if (!domain.includes(".") || domain === own) return;
    const known = found.get(domain) ?? {
      domain,
      observed: false,
      declared: false,
      observedEvidenceIds: [],
      declaredEvidenceIds: [],
      hosts: [],
      vendor: null,
      purpose: "unknown" as const,
    };
    known[how] = true;
    const name = host.toLowerCase();
    if (
      how === "observed" &&
      known.hosts.length < 5 &&
      !known.hosts.includes(name)
    )
      known.hosts.push(name);
    const ids =
      how === "observed"
        ? known.observedEvidenceIds
        : known.declaredEvidenceIds;
    if (!ids.includes(evidenceId)) ids.push(evidenceId);
    found.set(domain, known);
  };
  for (const source of report.evidence) {
    if (source.scanId !== report.id) continue;
    const observation = source.observation;
    if (
      source.kind === "observed_technical" &&
      observation?.type === "browser_consent_counts" &&
      observation.finalPageKnown !== false &&
      (!report.consentCoverage ||
        (source.consentScenario &&
          report.consentCoverage[source.consentScenario] === "measured"))
    )
      for (const host of observation.externalDomains)
        add(host, "observed", source.id);
    else if (
      source.kind === "declared_first_party" &&
      observation?.type === "policy_section"
    )
      for (const host of observation.providerHosts ?? [])
        add(host, "declared", source.id);
  }
  for (const { source, visit } of measuredContentVisits(report))
    for (const host of visit.externalDomains) add(host, "observed", source.id);

  // Company and purpose from the inventory, by registrable domain.
  const inventory = report.storageInventory;
  if (inventory) {
    const byId = new Map(
      inventory.classifications.map((item) => [item.itemId, item]),
    );
    for (const recipient of inventory.recipients) {
      const connection = found.get(registrableDomain(recipient.domain));
      const classified = byId.get(recipient.id);
      if (!connection || !classified) continue;
      const purpose = purposeGroup[classified.purpose] ?? "unknown";
      if (
        purposeRank.indexOf(purpose) < purposeRank.indexOf(connection.purpose)
      )
        connection.purpose = purpose;
      if (classified.vendor && !connection.vendor)
        connection.vendor = classified.vendor;
    }
  }
  return [...found.values()].sort((a, b) => a.domain.localeCompare(b.domain));
}
