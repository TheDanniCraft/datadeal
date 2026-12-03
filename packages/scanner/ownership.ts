import { connect } from "node:tls";
import { request } from "node:https";
import { registrableDomain } from "@datadeal/contracts";
import { resolvePublicAddress } from "./public-address";

/**
 * What a domain says about who runs it, from public facts only: the TLS
 * certificate it serves and where its homepage redirects. Companies put
 * their domains on one certificate (doubleclick.net's also covers 2mdn.net),
 * organisation-validated certificates name the company ("Criteo Technology
 * SAS" on both criteo.net and bidswitch.net), and bought-up products redirect
 * to their owner (hotjar.com → contentsquare.com).
 */
export type DomainOwnership = {
  domain: string;
  /** The host the certificate came from: the domain itself or a requested host. */
  host: string | null;
  /** The certificate's organisation (subject O), when the CA validated one. */
  certificateOrg: string | null;
  /** Other registrable domains on the same certificate, the first 30 A–Z. */
  certificateDomains: string[];
  /** How many other registrable domains the certificate names in all. */
  certificateDomainCount: number;
  /** The registrable domain its homepage redirects to, when another one. */
  redirectDomain: string | null;
};

/** Domains kept from a certificate; the count says how many it named. */
const keptDomains = 30;

/** Registrable domains as the sites' connections count them (private suffixes included). */
const root = (host: string) => {
  const name = host.replace(/^\*\./, "");
  return name.includes(".") ? registrableDomain(name) : null;
};

type Certificate = { org: string | null; domains: string[] };

/** The trusted certificate a host serves, or undefined when it serves none. */
async function certificate(
  host: string,
  signal: AbortSignal,
): Promise<Certificate | undefined> {
  const pinned = await resolvePublicAddress(host).catch(() => undefined);
  if (!pinned) return;
  return new Promise((resolve) => {
    const socket = connect({
      host: pinned.address,
      port: 443,
      servername: host,
      timeout: 8000,
    });
    const done = (value?: Certificate) => {
      signal.removeEventListener("abort", stop);
      socket.destroy();
      resolve(value);
    };
    const stop = () => done();
    if (signal.aborted) return done();
    signal.addEventListener("abort", stop);
    socket.once("secureConnect", () => {
      if (!socket.authorized) return done();
      const peer = socket.getPeerCertificate();
      const names = String(peer.subjectaltname ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.startsWith("DNS:"))
        .map((entry) => root(entry.slice(4)))
        .filter((name): name is string => Boolean(name));
      const org = [peer.subject?.O].flat()[0]?.trim() || null;
      done({ org, domains: [...new Set(names)] });
    });
    socket.once("timeout", () => done());
    socket.once("error", () => done());
  });
}

/** The registrable domain `https://domain/` ends up at, following Location headers. */
async function redirectTarget(
  domain: string,
  signal: AbortSignal,
): Promise<string | null> {
  let url = new URL(`https://${domain}/`);
  for (let hop = 0; hop < 5; hop++) {
    const pinned = await resolvePublicAddress(url.hostname).catch(
      () => undefined,
    );
    if (!pinned) return null;
    const location = await new Promise<string | undefined>((resolve) => {
      const req = request(
        url,
        {
          method: "GET",
          agent: false,
          signal,
          timeout: 8000,
          family: pinned.family,
          lookup: (_host, _options, callback) =>
            callback(null, pinned.address, pinned.family),
          headers: { "User-Agent": "DataDealResearch/1.0" },
        },
        (response) => {
          const code = response.statusCode ?? 0;
          response.destroy();
          resolve(
            [301, 302, 303, 307, 308].includes(code)
              ? response.headers.location
              : undefined,
          );
        },
      );
      req.on("timeout", () => req.destroy());
      req.on("error", () => resolve(undefined));
      req.end();
    });
    if (!location) break;
    const next = new URL(location, url);
    if (next.protocol !== "https:") break;
    url = next;
  }
  const target = root(url.hostname);
  return target && target !== domain ? target : null;
}

/**
 * Reads a domain's certificate (from the domain, else from the first of its
 * requested hosts that serves one: 2mdn.net itself has no address, s0.2mdn.net
 * has) and where its homepage redirects. Never throws.
 */
export async function readDomainOwnership(
  domain: string,
  hosts: readonly string[],
  signal: AbortSignal,
): Promise<DomainOwnership> {
  let found: { host: string; certificate: Certificate } | undefined;
  for (const host of [domain, `www.${domain}`, ...hosts].slice(0, 5)) {
    if (signal.aborted) break;
    const read = await certificate(host, signal).catch(() => undefined);
    if (read) {
      found = { host, certificate: read };
      break;
    }
  }
  const redirectDomain = await redirectTarget(domain, signal).catch(() => null);
  const others = (found?.certificate.domains ?? []).filter(
    (name) => name !== domain,
  );
  return {
    domain,
    host: found?.host ?? null,
    certificateOrg: found?.certificate.org ?? null,
    certificateDomains: others.sort().slice(0, keptDomains),
    certificateDomainCount: others.length,
    redirectDomain,
  };
}
