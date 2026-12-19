import { siteConfig, umamiPaths } from "@datadeal/config";

const websiteIdPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

/** The configured Umami origin, when it is a plain HTTPS origin. */
function umamiOrigin() {
  const umami = siteConfig().umami;
  if (!umami || !websiteIdPattern.test(umami.websiteId)) return;
  const origin = URL.parse(umami.origin);
  if (
    !origin ||
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.href !== origin.origin + "/"
  )
    return;
  return { origin: origin.origin, websiteId: umami.websiteId };
}

/**
 * Audience measurement in reduced mode: the tracker loads from a first-party
 * path and reports to a first-party path; both are proxied to Umami by the
 * rewrites below. No session recorder, heatmaps or replays.
 */
export function umamiConfig() {
  const umami = umamiOrigin();
  return umami
    ? { scriptPath: umamiPaths.script, websiteId: umami.websiteId }
    : undefined;
}

/** Next.js rewrites for the first-party tracker and collect endpoint. */
export function umamiRewrites() {
  const umami = umamiOrigin();
  return umami
    ? [
        { source: umamiPaths.script, destination: umami.origin + "/script.js" },
        { source: umamiPaths.send, destination: umami.origin + "/api/send" },
      ]
    : [];
}

const publicPages = new Set([
  "/",
  "/about",
  "/advertising-disclosure",
  "/articles",
  "/compare",
  "/data-flow",
  "/imprint",
  "/developers",
  "/learn",
  "/methodology",
  "/pricing",
  "/privacy",
  "/terms",
]);

export function publicPageCategory(pathname: string) {
  if (/^\/report\/[^/]+\/?$/.test(pathname)) return "/report";
  if (/^\/(articles|authors)\/[a-z0-9-]+\/?$/.test(pathname)) return pathname;
  return publicPages.has(pathname) ? pathname : undefined;
}
