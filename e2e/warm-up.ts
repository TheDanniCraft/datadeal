import type { FullConfig } from "@playwright/test";

/**
 * Compiles the main routes before the first test. The development server
 * compiles a route on its first request and then reloads open pages, which
 * would lose clicks in whichever test happens to run first.
 */
export default async function warmUp(config: FullConfig) {
  const { baseURL } = config.projects[0].use;
  for (const path of [
    "/",
    "/pricing",
    "/account",
    "/account/billing",
    "/developers",
    "/advertising-disclosure",
    "/compare",
    "/report/example.org",
    "/api/v1/domains/example.org",
    "/api/v1/domains/example.org/favicon",
  ])
    await fetch(baseURL + path, { headers: { Accept: "text/html" } });
}
