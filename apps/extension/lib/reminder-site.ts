import { parse } from "tldts";

export { allSites } from "./permissions";

// Built-in browser restrictions on content scripts. Enterprise policy may
// restrict additional sites, which the browser enforces at injection time.
const restrictedHosts = new Set(
  import.meta.env.FIREFOX
    ? [
        "accounts-static.cdn.mozilla.net",
        "accounts.firefox.com",
        "addons.cdn.mozilla.net",
        "addons.mozilla.org",
        "api.accounts.firefox.com",
        "content.cdn.mozilla.net",
        "discovery.addons.mozilla.org",
        "install.mozilla.org",
        "oauth.accounts.firefox.com",
        "profile.accounts.firefox.com",
        "support.mozilla.org",
        "sync.services.mozilla.com",
      ]
    : ["chrome.google.com", "chromewebstore.google.com"],
);

/** On when the person turned on "Show scores on all sites". */
export const formScoreKey = "formScoreAll";
/** Hosts the person excluded; each also covers its subdomains. */
export const formScoreSkipKey = "formScoreSkip";
/** The one registered content script for the score beside forms. */
export const formScoreScript = "form-score";

/** A site the score beside forms may run on, or undefined. */
export function reminderSite(input: string | undefined) {
  if (!input || !URL.canParse(input)) return;
  const url = new URL(input);
  const host = url.hostname;
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    host.includes("*") ||
    host.endsWith(".") ||
    restrictedHosts.has(host) ||
    host === "datadeal.app" ||
    host.endsWith(".datadeal.app")
  )
    return;
  const dns = parse(host, { allowPrivateDomains: true });
  if (dns.isIp || !dns.domain || (!dns.isIcann && !dns.isPrivate)) return;
  return { host, domain: dns.domain, id: "form-reminder-" + host };
}

/** The host someone typed into the skip list, or undefined. */
export function skipHost(input: string) {
  const value = input.trim().toLowerCase();
  if (!value) return;
  const site = reminderSite(
    /^https?:\/\//i.test(value) ? value : "https://" + value + "/",
  );
  return site?.host.replace(/^www\./, "");
}

/** Whether a host is on the skip list (the host itself or a subdomain). */
export function isSkipped(host: string, skipped: string[]) {
  return skipped.some((skip) => host === skip || host.endsWith("." + skip));
}

export function skipPatterns(skipped: string[]) {
  return skipped.flatMap((host) => [`*://${host}/*`, `*://*.${host}/*`]);
}

export function readSkipList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((host): host is string => typeof host === "string")
    : [];
}
