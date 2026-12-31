import { browser, type Browser } from "wxt/browser";
import { getDomain, parse } from "tldts";
import {
  scanWindowCheckScripts as checkScripts,
  type BrowserScanUpload,
  type BrowserScanVisit,
} from "@datadeal/contracts/browser-scan";
import type { ConsentCoverage } from "@datadeal/contracts";
import {
  describeWebStorage,
  inspectWebStorage,
  summarizeBrowserCookies,
} from "@datadeal/scanner/browser-storage";
import {
  outsideDomainLimit,
  storageInspectionLimit,
  webStorageSummary,
  type BrowserStorageSnapshot,
} from "@datadeal/contracts";
import { requestFieldCollector } from "@datadeal/collector/request-fields";
import { isRefusalPage } from "@datadeal/scanner/access-interstitial";
import { startFingerprintProbe } from "./fingerprinting";
import { answered, blockedInBrowser, type Interference } from "./interference";

export type { Interference } from "./interference";
import {
  consentControlInFrame,
  consentPatterns,
  consentSettleMs,
  type ConsentChoice,
} from "@datadeal/collector/consent";

/**
 * Runs DataDeal's homepage measurement in the visitor's own browser, in a
 * private window, for a site that blocks the server's scanner. It does what
 * the worker does: a visit before any choice, one after "Reject" and one
 * after "Accept all", each in a fresh private session. Only masked names and
 * value descriptions leave the browser, never cookie or storage values.
 */

export { scanPermissions as browserScanPermissions } from "./permissions";

export type ScanProgress = {
  step: "visit" | "pages" | "done";
  scenario?: BrowserScanVisit["scenario"];
  index: number;
  total: number;
};

/**
 * Why visits failed, in plain words, for the work page: the scan tab closes
 * itself in work mode, so its console is gone before anyone can read it.
 */
export const scanFailures: string[] = [];
function noteFailure(text: string, detail?: unknown) {
  const reason =
    detail instanceof Error
      ? detail.message
      : detail === undefined
        ? ""
        : typeof detail === "string"
          ? detail
          : JSON.stringify(detail);
  const line = reason ? `${text}: ${reason}` : text;
  console.warn("DataDeal scan:", line);
  if (scanFailures.length < 6) scanFailures.push(line.slice(0, 300));
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A page that stops answering must not stall the scan. */
function within<T>(work: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("timed out")), ms),
    ),
  ]);
}
const scriptTimeout = 8_000;
const visitTimeout = 75_000;

async function waitForLoad(tabId: number, timeout = 15_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    if (tab?.status === "complete") return;
    await delay(150);
  }
}

type Identities = {
  create(details: {
    name: string;
    color: string;
    icon: string;
  }): Promise<{ cookieStoreId: string }>;
  remove(cookieStoreId: string): Promise<unknown>;
  query(details: object): Promise<unknown[]>;
};
const identities = () =>
  (browser as unknown as { contextualIdentities?: Identities })
    .contextualIdentities;

/**
 * Firefox and Zen can give every visit its own throwaway container: an empty
 * cookie jar separate from the person's own windows, private ones included.
 * Other browsers fall back to a private window.
 */
export async function containersAvailable() {
  const api = identities();
  if (!api) return false;
  // Throws while containers are switched off in the browser.
  return api.query({}).then(
    () => true,
    () => false,
  );
}

const windowKey = "datadeal-scan-windows";
const windowSize = { focused: false, width: 1280, height: 900 } as const;
const containerName = "DataDeal scan";

// Every scan window this extension opened, so none is ever left behind.
// Kept in memory and in session storage (for a restarted background).
let openedWindows: number[] | undefined;
async function scanWindowIds() {
  if (!openedWindows) {
    const { [windowKey]: saved } = (await browser.storage.session
      .get(windowKey)
      .catch(() => ({}))) as { [windowKey]?: number[] };
    openedWindows = Array.isArray(saved) ? saved : [];
  }
  return openedWindows;
}
async function rememberWindows(ids: number[]) {
  openedWindows = ids;
  await browser.storage.session.set({ [windowKey]: ids }).catch(() => {});
}

/** Waits for a window that did not exist before to show up. */
async function newWindow(before: Set<number | undefined>, reported?: number) {
  if (reported !== undefined && !before.has(reported)) return reported;
  for (let tries = 0; tries < 20; tries++) {
    const fresh = (await browser.windows.getAll()).find(
      (window) => !before.has(window.id),
    );
    if (fresh?.id !== undefined) return fresh.id;
    await delay(150);
  }
}

/**
 * The one scan window, reused for every visit. Any other scan window still
 * around is closed. Some browsers (Zen) report another window from
 * windows.create, or list the new one late, so only a window that did not
 * exist before is trusted.
 */
async function scanWindow(privateMode: boolean) {
  let keep: number | undefined;
  for (const id of await scanWindowIds()) {
    const window = await browser.windows.get(id).catch(() => undefined);
    if (!window) continue;
    if (keep === undefined && window.incognito === privateMode) keep = id;
    else await browser.windows.remove(id).catch(() => {});
  }
  if (keep !== undefined) {
    await rememberWindows([keep]);
    return keep;
  }
  const before = new Set(
    (await browser.windows.getAll()).map((window) => window.id),
  );
  const created = await browser.windows.create({
    url: "about:blank",
    ...windowSize,
    ...(privateMode && { incognito: true }),
  });
  const id = await newWindow(before, created?.id);
  if (id === undefined) throw new Error("The scan window did not open");
  await rememberWindows([id]);
  return id;
}

/** Whether a window is one of the extension's scan windows. */
export async function isScanWindow(windowId: number) {
  return (await scanWindowIds()).includes(windowId);
}

/** Closes every scan window and removes leftover scan containers. */
export async function closeScanWindow() {
  for (const id of await scanWindowIds())
    await browser.windows.remove(id).catch(() => {});
  await rememberWindows([]);
  const api = identities();
  if (!api) return;
  const leftovers = (await api
    .query({ name: containerName })
    .catch(() => [])) as { cookieStoreId: string }[];
  for (const container of leftovers)
    await discardContainer(container.cookieStoreId);
}

/**
 * The visit's isolation: a fresh container when the browser has them, else
 * the private scan window. Returns the scan window it runs in.
 */
async function prepareScan() {
  const container = (await containersAvailable())
    ? await identities()!.create({
        name: containerName,
        color: "purple",
        icon: "fingerprint",
      })
    : undefined;
  const storeId = container?.cookieStoreId;
  const windowId = await scanWindow(!container);
  return { windowId, storeId };
}

/** The cookie store of the (private) scan window. */
async function windowStore(windowId: number) {
  const tabs = await browser.tabs.query({ windowId });
  const stores = await browser.cookies.getAllCookieStores();
  return stores.find((store) =>
    tabs.some((tab) => tab.id !== undefined && store.tabIds.includes(tab.id)),
  )?.id;
}

/**
 * Opens the visit's own tab straight at the site (some browsers never load a
 * tab in a background window that is navigated later) and checks it before
 * use, so a visit can never drive one of the person's own tabs.
 */
async function openTabAt(
  windowId: number,
  storeId: string | undefined,
  url: string,
) {
  const created = await browser.tabs.create({
    windowId,
    url,
    active: true,
    ...(storeId && { cookieStoreId: storeId }),
  } as Parameters<typeof browser.tabs.create>[0]);
  const tab =
    created.id === undefined
      ? undefined
      : await browser.tabs.get(created.id).catch(() => undefined);
  const inWindow = tab?.windowId === windowId;
  const isolated = storeId
    ? (tab as { cookieStoreId?: string } | undefined)?.cookieStoreId === storeId
    : tab?.incognito === true;
  if (!tab?.id || !inWindow || !isolated) {
    if (tab?.id !== undefined && inWindow)
      await browser.tabs.remove(tab.id).catch(() => {});
    throw new Error(
      storeId
        ? "the scan tab did not open in its own container"
        : "the scan tab did not open in the private scan window",
    );
  }
  return tab.id;
}

type StoredCookie = Browser.cookies.Cookie & {
  partitionKey?: { topLevelSite?: string; hasCrossSiteAncestor?: boolean };
};

/** Every cookie in a store, partitioned (CHIPS) ones included. */
async function allCookies(storeId: string): Promise<StoredCookie[]> {
  return browser.cookies
    .getAll({ storeId, partitionKey: {} } as Browser.cookies.GetAllDetails)
    .catch(() => browser.cookies.getAll({ storeId }))
    .catch(() => []);
}

const cookieUrl = (cookie: StoredCookie) =>
  (cookie.secure ? "https://" : "http://") +
  cookie.domain.replace(/^\./, "") +
  cookie.path;

/** Empties a cookie store. */
async function clearStore(storeId: string) {
  const cookies = await allCookies(storeId);
  await Promise.all(
    cookies.map((cookie) =>
      browser.cookies
        .remove({
          storeId,
          name: cookie.name,
          url: cookieUrl(cookie),
          ...(cookie.partitionKey && { partitionKey: cookie.partitionKey }),
        } as Browser.cookies.CookieDetails)
        .catch(() => {}),
    ),
  );
}

/** Puts a backed-up set of cookies back, exactly as they were. */
async function restoreCookies(storeId: string, saved: StoredCookie[]) {
  await Promise.all(
    saved.map((cookie) =>
      browser.cookies
        .set({
          storeId,
          url: cookieUrl(cookie),
          name: cookie.name,
          value: cookie.value,
          path: cookie.path,
          secure: cookie.secure,
          httpOnly: cookie.httpOnly,
          sameSite: cookie.sameSite,
          // A host-only cookie must not get a Domain attribute.
          ...(!cookie.hostOnly && { domain: cookie.domain }),
          ...(!cookie.session &&
            cookie.expirationDate !== undefined && {
              expirationDate: cookie.expirationDate,
            }),
          ...(cookie.partitionKey && { partitionKey: cookie.partitionKey }),
        } as Browser.cookies.SetDetails)
        .catch(() => {}),
    ),
  );
}

/**
 * The borrowed private jar's backup. Session storage lives in memory only, as
 * long as the private session itself, so a scan that dies halfway can still
 * give the cookies back (see restoreBorrowedJar) without writing private
 * browsing data to disk.
 */
const jarKey = "datadeal-cookiejar";
type BorrowedJar = { storeId: string; cookies: StoredCookie[] };

async function borrowJar(storeId: string): Promise<BorrowedJar> {
  const jar = { storeId, cookies: await allCookies(storeId) };
  await browser.storage.session.set({ [jarKey]: jar });
  await clearStore(storeId);
  return jar;
}

async function returnJar(jar: BorrowedJar) {
  await clearStore(jar.storeId);
  await restoreCookies(jar.storeId, jar.cookies);
  await browser.storage.session.remove(jarKey);
}

/** Gives back a jar a broken-off scan never returned. Runs at startup. */
export async function restoreBorrowedJar() {
  const { [jarKey]: jar } = await browser.storage.session
    .get(jarKey)
    .catch(() => ({}) as Record<string, undefined>);
  if (jar) await returnJar(jar as BorrowedJar).catch(() => {});
}

/** Wipes and removes a visit's container. */
async function discardContainer(storeId: string) {
  await clearStore(storeId);
  await identities()
    ?.remove(storeId)
    .catch(() => {});
}

const sameSite = (value?: string) =>
  value === "strict" ? "Strict" : value === "lax" ? "Lax" : "None";

async function snapshot(
  tabId: number,
  storeId: string | undefined,
  homepage: URL,
): Promise<BrowserStorageSnapshot> {
  const rows = await browser.cookies.getAll(storeId ? { storeId } : {});
  const cookies = summarizeBrowserCookies(
    rows.map((cookie) => ({
      name: cookie.name,
      value: cookie.value,
      domain: cookie.domain,
      expires: cookie.expirationDate ?? -1,
      secure: cookie.secure,
      httpOnly: cookie.httpOnly,
      sameSite: sameSite(cookie.sameSite),
    })),
    homepage,
  );
  const [inspection] = await within(
    browser.scripting.executeScript({
      target: { tabId },
      func: inspectWebStorage,
      args: [
        { expectedOrigin: homepage.origin, limit: storageInspectionLimit },
      ],
    }),
    scriptTimeout,
  ).catch(() => []);
  const web = inspection?.result
    ? webStorageSummary.safeParse(describeWebStorage(inspection.result)).data
    : undefined;
  return { cookies, web };
}

/** Finds the one consent control for a choice, as the worker does. */
async function findControl(tabId: number, choice: ConsentChoice) {
  const patterns = consentPatterns(choice);
  const deadline = Date.now() + 4000;
  let ambiguous = false;
  do {
    const counts = await within(
      browser.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: consentControlInFrame,
        args: [{ ...patterns, mode: "count" as const }],
      }),
      scriptTimeout,
    ).catch(() => []);
    const found = counts.filter((frame) => (frame.result as number) > 0);
    const [only] = found;
    if (found.length === 1 && only?.result === 1)
      return { frameId: only.frameId };
    ambiguous ||= found.length > 0;
    await delay(150);
  } while (Date.now() < deadline);
  if (ambiguous) return "inconclusive" as const;
  if (choice === "rejected") {
    // Pay or accept: a subscription instead of a reject button.
    const offers = await within(
      browser.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: consentControlInFrame,
        args: [{ ...patterns, mode: "subscription" as const }],
      }),
      scriptTimeout,
    ).catch(() => []);
    if (offers.some((frame) => (frame.result as number) > 0))
      return "subscription_required" as const;
  }
  return "control_unavailable" as const;
}

declare const DATADEAL_REPORT_ORIGIN: string;

/**
 * Before measuring anything: opens DataDeal's check page where the visits
 * run and confirms that typical consent-manager and tracker scripts load
 * there. An ad blocker, the browser's tracking protection or a DNS filter
 * would hide exactly what DataDeal measures, so work waits until it is gone.
 * Returns what interferes, or nothing when the scan window is clean.
 */
export async function checkScanWindow(): Promise<Interference | undefined> {
  const { windowId, storeId: containerStore } = await prepareScan();
  const results = new Map<string, Interference | "loaded">();
  const script = (url: string) => checkScripts.find((known) => url === known);
  const filter = {
    windowId,
    urls: checkScripts.map((url) => url.split("?")[0] + "*"),
  };
  const onDone = (details: { url: string }) => {
    const known = script(details.url);
    if (known) results.set(known, "loaded");
  };
  const onError = (details: { url: string; error: string }) => {
    const known = script(details.url);
    if (known)
      results.set(
        known,
        answered(details.error)
          ? "loaded"
          : (blockedInBrowser(details.error) ?? "filter"),
      );
  };
  browser.webRequest.onCompleted.addListener(onDone, filter);
  browser.webRequest.onErrorOccurred.addListener(onError, filter);
  let tabId = -1;
  let borrowed: BorrowedJar | undefined;
  try {
    const storeId = containerStore ?? (await windowStore(windowId));
    if (!containerStore && storeId) borrowed = await borrowJar(storeId);
    tabId = await openTabAt(
      windowId,
      containerStore,
      DATADEAL_REPORT_ORIGIN + "/api/v1/volunteer/check",
    );
    const deadline = Date.now() + 15_000;
    while (results.size < checkScripts.length && Date.now() < deadline)
      await delay(200);
    const found = [...results.values()];
    // Blocked by something in the browser is the clearest answer; a script
    // that failed or never answered points to a network filter.
    return (
      found.find((result) => result === "extension") ??
      found.find((result) => result === "browser") ??
      (found.includes("filter") || results.size < checkScripts.length
        ? "filter"
        : undefined)
    );
  } finally {
    browser.webRequest.onCompleted.removeListener(onDone);
    browser.webRequest.onErrorOccurred.removeListener(onError);
    if (tabId >= 0) await browser.tabs.remove(tabId).catch(() => {});
    if (containerStore) await discardContainer(containerStore);
    if (borrowed) await returnJar(borrowed).catch(() => {});
  }
}

type Pending = {
  url: string;
  method: string;
  body?: string;
  frameUrl: string;
  topLevel: boolean;
};

async function visit(
  requested: URL,
  scenario: BrowserScanVisit["scenario"],
  capturePages: boolean,
  opened: number[],
): Promise<{
  visit?: BrowserScanVisit;
  outcome: ConsentCoverage["default"];
  pages: { url: string; html: string }[];
  /** The site showed this browser a bot check too. */
  blocked?: boolean;
  /** Something in the browser blocked requests; the visit is not used. */
  interfered?: Interference;
}> {
  const { windowId, storeId: containerStore } = await prepareScan();
  let tabId = -1;
  const homeDomain = getDomain(requested.hostname, {
    allowPrivateDomains: true,
  });
  // The site may redirect (e.g. reddit.com to www.reddit.com); the page it
  // lands on is the homepage for this visit.
  let homepage = requested;
  const onSite = (href?: string) =>
    !!href &&
    /^https?:/.test(href) &&
    getDomain(new URL(href).hostname, { allowPrivateDomains: true }) ===
      homeDomain;
  const network = requestFieldCollector(requested);
  const fingerprint = await startFingerprintProbe(requested);
  const pending = new Map<string, Pending>();
  const adapters = new Map<string, Parameters<typeof network.request>[0]>();
  let requests = 0;
  let choiceStart: number | undefined;
  const externalDomains = new Set<string>();
  const responseDomains = new Set<string>();
  const afterChoiceDomains = new Set<string>();
  let domainLimitReached = false;
  let interfered: Interference | undefined;
  // The scan window holds only this visit's tab (and a blank placeholder).
  const filter = { windowId, urls: ["<all_urls>"] };

  const onBefore = (
    details: Browser.webRequest.OnBeforeRequestDetails,
  ): undefined => {
    if (!/^https?:/.test(details.url)) return;
    requests++;
    fingerprint.request(
      details.url,
      choiceStart === undefined ? "before_choice" : "after_choice",
    );
    const raw = details.requestBody?.raw?.[0]?.bytes;
    const form = details.requestBody?.formData;
    pending.set(details.requestId, {
      url: details.url,
      method: details.method,
      body: raw
        ? new TextDecoder().decode(raw)
        : form
          ? new URLSearchParams(
              Object.entries(form).flatMap(([key, values]) =>
                (values as string[]).map((value) => [key, value]),
              ),
            ).toString()
          : undefined,
      frameUrl:
        (details as { documentUrl?: string }).documentUrl ??
        details.initiator ??
        homepage.origin,
      topLevel: details.frameId === 0,
    });
    const target = parse(details.url, { allowPrivateDomains: true });
    if (
      (target.isIcann || target.isPrivate) &&
      target.domain &&
      target.domain !== homeDomain
    ) {
      if (externalDomains.size < outsideDomainLimit)
        externalDomains.add(target.domain);
      else if (!externalDomains.has(target.domain)) domainLimitReached = true;
      if (choiceStart !== undefined) {
        if (afterChoiceDomains.size < outsideDomainLimit)
          afterChoiceDomains.add(target.domain);
        else if (!afterChoiceDomains.has(target.domain))
          domainLimitReached = true;
      }
    }
  };
  const onHeaders = (
    details: Browser.webRequest.OnBeforeSendHeadersDetails,
  ): undefined => {
    const request = pending.get(details.requestId);
    if (!request) return;
    const headers = Object.fromEntries(
      (details.requestHeaders ?? []).map(({ name, value }) => [
        name.toLowerCase(),
        value ?? "",
      ]),
    );
    if (request.body && !headers["content-type"])
      headers["content-type"] = /^[{[]/.test(request.body.trim())
        ? "application/json"
        : "text/plain";
    const body = request.body;
    const adapter = {
      url: () => request.url,
      method: () => request.method,
      headers: () => headers,
      postDataBuffer: () =>
        body === undefined
          ? null
          : { length: body.length, toString: () => body },
      frame: () => ({
        url: () => request.frameUrl,
        parentFrame: () => (request.topLevel ? null : {}),
      }),
    };
    adapters.set(details.requestId, adapter);
    network.request(
      adapter,
      choiceStart === undefined ? "before_choice" : "after_choice",
    );
  };
  const onResponse = (details: Browser.webRequest.OnResponseStartedDetails) => {
    const adapter = adapters.get(details.requestId);
    if (adapter) network.response(adapter);
    adapters.delete(details.requestId);
    pending.delete(details.requestId);
    const target = getDomain(details.url, { allowPrivateDomains: true });
    if (target && externalDomains.has(target)) responseDomains.add(target);
  };
  const onError = (details: Browser.webRequest.OnErrorOccurredDetails) => {
    interfered ??= blockedInBrowser(details.error);
  };
  browser.webRequest.onBeforeRequest.addListener(onBefore, filter, [
    "requestBody",
  ]);
  browser.webRequest.onErrorOccurred.addListener(onError, filter);
  browser.webRequest.onBeforeSendHeaders.addListener(onHeaders, filter, [
    "requestHeaders",
  ]);
  browser.webRequest.onResponseStarted.addListener(onResponse, filter);

  const pages: { url: string; html: string }[] = [];
  let borrowed: BorrowedJar | undefined;
  try {
    const storeId = containerStore ?? (await windowStore(windowId));
    // Private windows share one jar with the person's own private tabs:
    // borrow it empty for this visit and give their cookies back afterwards.
    if (!containerStore && storeId) borrowed = await borrowJar(storeId);
    const navigationStartedAt = new Date().toISOString();
    tabId = await openTabAt(windowId, containerStore, requested.href);
    opened.push(tabId);
    await waitForLoad(tabId);
    if (!onSite((await browser.tabs.get(tabId)).url)) {
      // Some browsers hold back loading in a background window: bring the
      // scan window forward once and load the site again.
      await browser.windows.update(windowId, { focused: true }).catch(() => {});
      await browser.tabs.update(tabId, { url: requested.href }).catch(() => {});
      await waitForLoad(tabId);
    }
    const loaded = await browser.tabs.get(tabId);
    if (!onSite(loaded.url)) {
      noteFailure(
        `${scenario} visit never reached the site`,
        `tab is at "${loaded.url ?? "nothing"}" (${loaded.status ?? "?"})${containerStore ? ", in a container" : ", in a private window"}`,
      );
      return { outcome: "inconclusive", pages };
    }
    homepage = new URL(new URL(loaded.url!).origin + "/");
    const [shown] = await within(
      browser.scripting.executeScript({
        target: { tabId },
        func: () => document.documentElement.outerHTML,
      }),
      scriptTimeout,
    ).catch(() => []);
    if (isRefusalPage(String(shown?.result ?? "")))
      return { outcome: "inconclusive", pages, blocked: true };

    let beforeChoice: BrowserStorageSnapshot | undefined;
    let beforeChoiceSnapshotAt: string | undefined;
    if (scenario !== "default") {
      const found = await findControl(tabId, scenario);
      if (typeof found === "string") return { outcome: found, pages };
      // As in the worker: snapshot just before the click.
      beforeChoice = await snapshot(tabId, storeId, homepage).catch(
        () => undefined,
      );
      await fingerprint.beforeChoice(tabId);
      choiceStart = requests;
      await within(
        browser.scripting.executeScript({
          target: { tabId, frameIds: [found.frameId] },
          func: consentControlInFrame,
          args: [{ ...consentPatterns(scenario), mode: "click" as const }],
        }),
        scriptTimeout,
      ).catch(() => []);
    } else {
      beforeChoice = await snapshot(tabId, storeId, homepage).catch(
        () => undefined,
      );
    }
    if (beforeChoice) beforeChoiceSnapshotAt = new Date().toISOString();
    await delay(consentSettleMs);
    const landed = new URL((await browser.tabs.get(tabId)).url ?? "");
    if (landed.origin !== homepage.origin)
      return { outcome: "inconclusive", pages };
    const end = await snapshot(tabId, storeId, homepage);
    const endSnapshotAt = new Date().toISOString();
    await fingerprint.end(tabId);
    if (interfered) {
      noteFailure(`${scenario} visit had requests blocked in the browser`);
      return { outcome: "inconclusive", pages: [], interfered };
    }

    if (capturePages) {
      // The rendered homepage and up to three privacy pages, for the
      // server's policy reading (the site refuses the server's requests).
      const [home] = await within(
        browser.scripting.executeScript({
          target: { tabId },
          func: () => ({
            html: document.documentElement.outerHTML,
            links: Array.from(document.querySelectorAll("a[href]"))
              .map((a) => ({
                href: (a as HTMLAnchorElement).href,
                text: (a.textContent ?? "").trim(),
              }))
              .filter(({ href, text }) =>
                /privacy|datenschutz|cookie|polic/i.test(href + " " + text),
              ),
          }),
        }),
        scriptTimeout,
      ).catch(() => []);
      const result = home?.result;
      if (result) {
        pages.push({
          url: landed.origin + landed.pathname,
          html: result.html.slice(0, 1_500_000),
        });
        const links = [
          ...new Set(
            result.links
              .map(({ href }) => href.split("#")[0] ?? href)
              .filter((href) => href.startsWith("https://")),
          ),
        ].slice(0, 3);
        for (const link of links) {
          await browser.tabs.update(tabId, { url: link });
          await waitForLoad(tabId);
          await delay(800);
          const [page] = await within(
            browser.scripting.executeScript({
              target: { tabId },
              func: () => ({
                url: location.href,
                html: document.documentElement.outerHTML,
              }),
            }),
            scriptTimeout,
          ).catch(() => []);
          if (page?.result && !isRefusalPage(page.result.html))
            pages.push({
              url: page.result.url,
              html: page.result.html.slice(0, 1_500_000),
            });
        }
      }
    }

    return {
      outcome: "measured",
      pages,
      visit: {
        scenario,
        visitedUrl: landed.origin + landed.pathname,
        network: network.results(),
        observation: {
          type: "browser_consent_counts",
          freshContext: true,
          finalPageKnown: true,
          capture: {
            navigationStartedAt,
            ...(beforeChoiceSnapshotAt && { beforeChoiceSnapshotAt }),
            endSnapshotAt,
            settleMs: consentSettleMs,
          },
          requests,
          cookies: end.cookies.total,
          ...(end.web && {
            storage: {
              localEntries: end.web.local.total,
              sessionEntries: end.web.session.total,
            },
          }),
          storageSummary: { ...(beforeChoice && { beforeChoice }), end },
          externalDomains: [...externalDomains].sort(),
          responseDomains: [...responseDomains].sort(),
          domainLimitReached,
          requestInspection: network.inspection(),
          fingerprinting: fingerprint.result(),
          ...(choiceStart !== undefined && {
            afterChoice: {
              requests: requests - choiceStart,
              externalDomains: [...afterChoiceDomains].sort(),
              ...(scenario === "accepted" && { acceptedAll: true }),
            },
          }),
        },
      },
    };
  } catch (error) {
    noteFailure(`${scenario} visit failed`, error);
    return { outcome: "inconclusive", pages };
  } finally {
    browser.webRequest.onBeforeRequest.removeListener(onBefore);
    browser.webRequest.onBeforeSendHeaders.removeListener(onHeaders);
    browser.webRequest.onResponseStarted.removeListener(onResponse);
    browser.webRequest.onErrorOccurred.removeListener(onError);
    await fingerprint.stop();
    // Only the visit's own tab closes; its container is wiped and removed,
    // a borrowed private jar is given back.
    if (tabId >= 0) await browser.tabs.remove(tabId).catch(() => {});
    if (containerStore) await discardContainer(containerStore);
    if (borrowed) await returnJar(borrowed).catch(() => {});
    await delay(400);
  }
}

export async function runBrowserScan(
  domain: string,
  onProgress: (progress: ScanProgress) => void,
  /** Work mode keeps the scan window open for the next job. */
  { keepWindow = false }: { keepWindow?: boolean } = {},
): Promise<
  BrowserScanUpload & { blocked: boolean; interfered?: Interference }
> {
  const homepage = new URL("https://" + domain + "/");
  const coverage: ConsentCoverage = {
    default: "untested",
    rejected: "untested",
    accepted: "untested",
  };
  const visits: BrowserScanVisit[] = [];
  let pages: { url: string; html: string }[] = [];
  let finalHome = homepage;
  let blocked = false;
  let interfered: Interference | undefined;
  const scenarios = ["default", "rejected", "accepted"] as const;
  for (const [index, scenario] of scenarios.entries()) {
    onProgress({ step: "visit", scenario, index, total: scenarios.length });
    const opened: number[] = [];
    const result = await within(
      visit(finalHome, scenario, scenario === "default", opened),
      visitTimeout,
    ).catch(async (error) => {
      noteFailure(`${scenario} visit stopped`, error);
      // Close the stuck visit tab so the next visit starts clean.
      for (const id of opened) await browser.tabs.remove(id).catch(() => {});
      await delay(400);
      return { outcome: "inconclusive" as const, pages: [] };
    });
    coverage[scenario] = result.outcome;
    blocked ||= "blocked" in result && Boolean(result.blocked);
    if ("interfered" in result && result.interfered) {
      // One blocked visit means a blocker is there for all of them: nothing
      // from this site is used.
      interfered = result.interfered;
      visits.length = 0;
      pages = [];
      break;
    }
    if ("visit" in result && result.visit) {
      visits.push(result.visit);
      // Follow the site's own redirect (e.g. to www.) for later visits.
      if (scenario === "default")
        finalHome = new URL(new URL(result.visit.visitedUrl).origin + "/");
    }
    if (result.pages.length) pages = result.pages;
  }
  if (!keepWindow) await closeScanWindow();
  onProgress({ step: "done", index: 3, total: 3 });
  const agent = navigator.userAgent;
  return {
    blocked,
    ...(interfered && { interfered }),
    blockedRequests: 0,
    domain,
    homepageUrl: finalHome.href,
    collector: {
      browser: /Firefox\//.test(agent)
        ? "firefox"
        : /Edg\//.test(agent)
          ? "edge"
          : /Chrome\//.test(agent)
            ? "chrome"
            : "other",
      version: (
        agent.match(/(?:Firefox|Edg|Chrome)\/([\d.]+)/)?.[1] ?? ""
      ).slice(0, 40),
      extension: browser.runtime.getManifest().version.slice(0, 20),
    },
    coverage,
    visits,
    pages,
  };
}
