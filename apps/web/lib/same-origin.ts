import { appOrigin } from "@datadeal/config";

/**
 * True for a request sent by DataDeal's own pages. The extension never calls
 * these APIs itself: its results go through a signed-in DataDeal page.
 */
export function sameOrigin(request: Request) {
  const incoming = new URL(request.url);
  const configured = new URL(appOrigin());
  const origin = request.headers.get("origin");
  const loopback = (host: string) =>
    ["localhost", "127.0.0.1", "[::1]"].includes(host);
  return (
    origin === configured.origin ||
    (process.env.NODE_ENV === "development" &&
      origin === incoming.origin &&
      loopback(incoming.hostname) &&
      loopback(configured.hostname))
  );
}

/** Locally one browser result is enough to see the whole flow. */
export function singleBrowserScan() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.DATADEAL_BROWSER_SCAN_SINGLE === "true"
  );
}
