import { expect, test, type BrowserContext } from "@playwright/test";
import { siteConfig, umamiPaths } from "../packages/config";

const website = siteConfig().umami?.websiteId;
test.skip(!website, "Requires a site profile with Umami configured.");

/**
 * Serves a stand-in for Umami's tracker on the first-party path, so the test
 * checks what DataDeal asks the tracker to send without reaching Umami.
 */
async function fakeUmami(context: BrowserContext) {
  const requests: {
    path: string;
    body: unknown;
    cookie?: string;
  }[] = [];
  const scripts: string[] = [];
  await context.route("**" + umamiPaths.script, async (route) => {
    scripts.push(route.request().url());
    await route.fulfill({
      contentType: "application/javascript",
      body: `(() => {
        const script = document.currentScript;
        const host = script.dataset.hostUrl;
        const defaults = () => ({
          website: script.dataset.websiteId,
          hostname: location.hostname,
          language: "en-US",
          screen: "1280x720",
          title: document.title,
          url: location.pathname + location.search,
          referrer: document.referrer,
        });
        window.umami = {
          track: (make) => fetch(host + "/api/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "event", payload: make(defaults()) }),
            credentials: "omit",
          }),
        };
      })();`,
    });
  });
  await context.route("**" + umamiPaths.send, async (route) => {
    const request = route.request();
    const headers = await request.allHeaders();
    requests.push({
      path: new URL(request.url()).pathname,
      body: request.postDataJSON(),
      cookie: headers.cookie,
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  return { requests, scripts };
}

test("counts public page types first-party without a consent prompt and skips GPC visitors", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  test.setTimeout(60_000);
  const { requests, scripts } = await fakeUmami(context);
  await page.goto(
    "/report/private-lookup.example?email=private%40example.org#evidence-1",
  );
  await expect.poll(() => requests.length).toBe(1);
  await page.evaluate(() =>
    history.replaceState(null, "", "?lookup=another.example#another-evidence"),
  );
  await page.locator("footer").getByRole("link", { name: "API docs" }).click();
  await expect(page).toHaveURL(/\/developers$/, { timeout: 30_000 });
  await expect.poll(() => requests.length).toBe(2);
  await page
    .locator("footer")
    .getByRole("link", { name: "Terms", exact: true })
    .click();
  await expect(page).toHaveURL(/\/terms$/, { timeout: 30_000 });
  await expect.poll(() => requests.length).toBe(3);
  await page.goto("/account/billing?return=private-account");
  await page.locator("footer").waitFor();
  await page
    .locator("footer")
    .getByRole("link", { name: "Privacy", exact: true })
    .click();
  await expect.poll(() => requests.length).toBe(4);
  const hostname = new URL(page.url()).hostname;
  expect(requests).toEqual(
    ["/report", "/developers", "/terms", "/privacy"].map((url) => ({
      path: umamiPaths.send,
      body: {
        type: "event",
        payload: {
          website,
          hostname,
          language: "en-US",
          screen: "1280x720",
          url,
        },
      },
      cookie: undefined,
    })),
  );
  // The tracker is loaded from our own origin, once per full page load.
  expect(scripts.map((url) => new URL(url).origin)).toEqual([
    new URL(baseURL!).origin,
    new URL(baseURL!).origin,
  ]);

  // Global Privacy Control opts the browser out of counting.
  const signaled = await browser.newContext({
    baseURL,
    extraHTTPHeaders: { "Sec-GPC": "1" },
  });
  try {
    const gpc = await fakeUmami(signaled);
    await signaled.addInitScript(() =>
      Object.defineProperty(navigator, "globalPrivacyControl", { value: true }),
    );
    const gpcPage = await signaled.newPage();
    await gpcPage.goto("/developers");
    await gpcPage.locator("footer").waitFor();
    await gpcPage.waitForTimeout(1000);
    expect(gpc.scripts).toEqual([]);
    expect(gpc.requests).toEqual([]);
  } finally {
    await signaled.close();
  }
});
