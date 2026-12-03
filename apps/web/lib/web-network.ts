import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import { hostingPlatform, type ConnectionPurpose } from "@datadeal/contracts";
import { getDomain } from "tldts";

export type NetworkConnection = {
  domain: string;
  observed: boolean;
  declared: boolean;
  company: string | null;
  purpose: ConnectionPurpose;
};

export type NetworkSite = {
  domain: string;
  score: number | null;
  grade: string;
  category: string | null;
  connections: NetworkConnection[];
};

export type WebNode = {
  id: string;
  /** A scanned site, or a company or service several of them use. */
  kind: "site" | "service";
  label: string;
  /** For services: the domains behind it (google.com, doubleclick.net…). */
  domains: string[];
  /**
   * Other companies' hosting platforms its domains run on: Meta's bucket on
   * amazonaws.com (Amazon). A company's own platform (Google's
   * googleapis.com), and one whose operator is unclear, are left out.
   */
  platforms: { domain: string; company: string }[];
  /**
   * Hosts whose favicon stands for it, best first, tried in order: Google's
   * is google.com, not 2mdn.net.
   */
  icons: string[];
  /** What it is used for, most telling first (advertising before needed). */
  purposes: ConnectionPurpose[];
  /** Sites in the drawing that connect to it. */
  loadedBy: number;
  /** Connections only this site has, too many to draw one by one. */
  solo: number;
  score: number | null;
  grade: string | null;
  category: string | null;
  /** Position and radius in the drawing's own units. */
  x: number;
  y: number;
  r: number;
};

export type WebLink = {
  source: string;
  target: string;
  /**
   * How the connection is known: seen in the browser, only named in the
   * privacy policy, or a scanned site belonging to the company it joins.
   */
  kind: "observed" | "declared" | "owner";
};

export type WebNetwork = {
  nodes: WebNode[];
  links: WebLink[];
  width: number;
  height: number;
};

/** Margin around the drawing for labels, in drawing units. */
const margin = 60;

/** A small seeded generator, so every layout of the same data is the same. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const companyKey = (company: string) => "company:" + company.toLowerCase();

/**
 * The scanned sites and what they connect to, as a network, the way each
 * report's data-flow graph draws one site:
 * - a connection to another scanned site joins the two sites;
 * - other connections join the company behind them (every Google domain
 *   is one Google node), or the domain when the company is unknown;
 * - a scanned site owned by a company in the drawing joins that company;
 * - companies and domains only one site connects to are counted on it.
 */
export function buildNetwork(sites: NetworkSite[]) {
  const scanned = new Set(sites.map((site) => site.domain));
  type Service = {
    label: string;
    domains: Set<string>;
    /** Sites loading each of its domains, to find the best known one. */
    reach: Map<string, number>;
    purposes: Map<ConnectionPurpose, number>;
    sites: Set<string>;
  };
  const services = new Map<string, Service>();
  // site → target → seen in the browser at least once
  const edges = new Map<string, Map<string, boolean>>();
  const owners = new Map<string, string>();
  for (const site of sites) {
    const targets = new Map<string, boolean>();
    edges.set(site.domain, targets);
    for (const connection of site.connections) {
      if (connection.domain === site.domain) continue;
      let target: string;
      if (scanned.has(connection.domain)) {
        target = connection.domain;
        if (connection.company)
          owners.set(connection.domain, companyKey(connection.company));
      } else {
        target = connection.company
          ? companyKey(connection.company)
          : connection.domain;
        const service = services.get(target) ?? {
          label: connection.company ?? connection.domain,
          domains: new Set(),
          reach: new Map(),
          purposes: new Map(),
          sites: new Set(),
        };
        service.domains.add(connection.domain);
        service.reach.set(
          connection.domain,
          (service.reach.get(connection.domain) ?? 0) + 1,
        );
        service.sites.add(site.domain);
        service.purposes.set(
          connection.purpose,
          (service.purposes.get(connection.purpose) ?? 0) + 1,
        );
        services.set(target, service);
      }
      targets.set(
        target,
        (targets.get(target) ?? false) || connection.observed,
      );
    }
  }
  // Who runs each hosting platform: the company that most of the names on
  // it belong to, as the analysis names them (googleapis.com → Google), when
  // at least three do and they are most of them. One customer's bucket does
  // not make amazonaws.com theirs.
  const platformNames = new Map<string, Map<string, string>>();
  for (const site of sites)
    for (const connection of site.connections) {
      const platform = hostingPlatform(connection.domain);
      if (!platform || !connection.company) continue;
      const names = platformNames.get(platform) ?? new Map<string, string>();
      names.set(connection.domain, connection.company);
      platformNames.set(platform, names);
    }
  const platformOwners = new Map<string, string>();
  for (const [platform, names] of platformNames) {
    const votes = new Map<string, number>();
    for (const company of names.values())
      votes.set(company, (votes.get(company) ?? 0) + 1);
    const [company, count] = [...votes].sort(
      ([a, x], [b, y]) => y - x || a.localeCompare(b),
    )[0];
    if (count >= 3 && count * 2 > names.size)
      platformOwners.set(platform, company);
  }
  const drawn = new Set(
    [...services].flatMap(([key, service]) =>
      service.sites.size >= 2 ? [key] : [],
    ),
  );
  const loadedBy = new Map<string, number>();
  for (const targets of edges.values())
    for (const target of targets.keys())
      loadedBy.set(target, (loadedBy.get(target) ?? 0) + 1);

  const nodes: Omit<WebNode, "x" | "y" | "r">[] = [];
  const links: WebLink[] = [];
  for (const site of sites) {
    const targets = edges.get(site.domain)!;
    nodes.push({
      id: site.domain,
      kind: "site",
      label: site.domain,
      domains: [site.domain],
      platforms: [],
      icons: [site.domain],
      purposes: [],
      loadedBy: loadedBy.get(site.domain) ?? 0,
      solo: [...targets.keys()].filter(
        (target) => !scanned.has(target) && !drawn.has(target),
      ).length,
      score: site.score,
      grade: site.grade,
      category: site.category,
    });
    for (const [target, observed] of targets)
      if (scanned.has(target) || drawn.has(target))
        links.push({
          source: site.domain,
          target,
          kind: observed ? "observed" : "declared",
        });
  }
  for (const key of drawn) {
    const service = services.get(key)!;
    const purposes = (["advertising", "analytics", "needed"] as const).filter(
      (purpose) => service.purposes.has(purpose),
    );
    nodes.push({
      id: key,
      kind: "service",
      label: service.label,
      domains: [...service.domains].sort(),
      platforms: [
        ...new Set(
          [...service.domains].flatMap(
            (domain) => hostingPlatform(domain) ?? [],
          ),
        ),
      ]
        .sort()
        .flatMap((domain) => {
          const company = platformOwners.get(domain);
          return company && company !== service.label
            ? [{ domain, company }]
            : [];
        }),
      icons: serviceIcons(key, service.label, service.reach, owners),
      purposes,
      loadedBy: service.sites.size,
      solo: 0,
      score: null,
      grade: null,
      category: null,
    });
  }
  // google.com the site, joined to Google the company, unless it already
  // connects to it on its own.
  for (const [site, owner] of owners)
    if (
      drawn.has(owner) &&
      !links.some((link) => link.source === site && link.target === owner)
    )
      links.push({ source: site, target: owner, kind: "owner" });
  return { nodes, links };
}

/**
 * Hosts to draw a company's favicon from, best first, at most four. Its
 * domains sorted A–Z start with ad and CDN hosts that have no icon (Google's
 * first is 2mdn.net), so these come first: a scanned site it owns
 * (google.com), its domains named after it (criteo.com before browser-intake-criteo.com),
 * then the domains most sites load. Subdomains give way to their
 * registrable domain, where icons live.
 */
export function serviceIcons(
  key: string,
  label: string,
  reach: ReadonlyMap<string, number>,
  owners: ReadonlyMap<string, string>,
) {
  const root = (host: string) => getDomain(host) ?? host;
  const name = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "");
  const flat = (host: string) => host.replace(/[^a-z0-9]/g, "");
  const roots = [...reach]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([host]) => root(host));
  const named =
    name.length >= 3
      ? roots
          .filter((host) => flat(host).includes(name))
          .sort(
            (a, b) =>
              Number(!flat(a).startsWith(name)) -
                Number(!flat(b).startsWith(name)) ||
              a.length - b.length ||
              a.localeCompare(b),
          )
      : [];
  const icons = [
    ...[...owners].filter(([, owner]) => owner === key).map(([site]) => site),
    ...named,
    ...roots,
  ];
  return [...new Set(icons)].slice(0, 4);
}

/** A node's radius: sites a fixed size, services by how many use them. */
export function nodeRadius(
  node: Pick<WebNode, "kind" | "loadedBy">,
  most: number,
) {
  const reach = Math.sqrt(node.loadedBy / Math.max(1, most));
  return node.kind === "site" ? 18 + 10 * reach : 12 + 34 * reach;
}

/**
 * Lays the network out with a force simulation: linked nodes pull
 * together, all push apart and nothing overlaps. Seeded, so the same data
 * always gives the same picture; run on the server only.
 */
export function layoutNetwork(sites: NetworkSite[]): WebNetwork {
  const { nodes, links } = buildNetwork(sites);
  if (!nodes.length) return { nodes: [], links: [], width: 0, height: 0 };
  const most = Math.max(
    1,
    ...nodes.map((node) => (node.kind === "service" ? node.loadedBy : 0)),
  );
  type Simulated = Omit<WebNode, "x" | "y"> & SimulationNodeDatum;
  const simulated: Simulated[] = nodes.map((node) => ({
    ...node,
    r: nodeRadius(node, most),
  }));
  const simulatedLinks = links.map((link) => ({ ...link }));
  const simulation = forceSimulation(simulated)
    .randomSource(seeded(20261130))
    .force(
      "link",
      forceLink<Simulated, WebLink>(simulatedLinks)
        .id((node) => node.id)
        .distance((link) => (link.kind === "owner" ? 40 : 80))
        .strength((link) => (link.kind === "observed" ? 0.25 : 0.15)),
    )
    .force(
      "charge",
      forceManyBody<Simulated>().strength((node) => -90 - node.r * 6),
    )
    .force(
      "collide",
      forceCollide<Simulated>((node) => node.r + 16),
    )
    .force("x", forceX(0).strength(0.04))
    .force("y", forceY(0).strength(0.06))
    .stop();
  for (let tick = 0; tick < 500; tick++) simulation.tick();

  const xs = simulated.map((node) => node.x ?? 0);
  const ys = simulated.map((node) => node.y ?? 0);
  const left = Math.min(...xs) - margin;
  const top = Math.min(...ys) - margin;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    nodes: simulated.map(
      ({
        x,
        y,
        vx: _vx,
        vy: _vy,
        fx: _fx,
        fy: _fy,
        index: _index,
        ...node
      }) => ({
        ...node,
        r: round(node.r),
        x: round((x ?? 0) - left),
        y: round((y ?? 0) - top),
      }),
    ),
    links,
    width: Math.ceil(Math.max(...xs) - left + margin),
    height: Math.ceil(Math.max(...ys) - top + margin),
  };
}
