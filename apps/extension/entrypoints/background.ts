import "../lib/zod-setup";
import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import {
  allSites,
  formScoreKey,
  formScoreScript,
  formScoreSkipKey,
  isSkipped,
  readSkipList,
  reminderSite,
  skipPatterns,
} from "../lib/reminder-site";
import { getDomain } from "tldts";
import { domainLookup, siteDomain } from "@datadeal/contracts";
import { gradeColors, publishedRating, type Rating } from "../lib/popup-rating";
import { scoreIcon, tileColors } from "../lib/score-icon";
import {
  browserScanPermissions,
  containersAvailable,
  isScanWindow,
  restoreBorrowedJar,
} from "../lib/browser-scan";
import { hasWorkConsent } from "../lib/work-consent";
import { resumeWork, startWork, stopWork, workStatus } from "../lib/work-mode";

declare const DATADEAL_REPORT_ORIGIN: string;

const script = "/form-reminder.js";
// Set while DataDeal's work page waits for the work-mode permissions, so the
// popup and settings offer the Allow step to work-mode users only.
const workSetupKey = "datadeal-work-setup";
const workSetupMs = 24 * 3600_000;

/** Removes the score from open tabs, all of them or the matching ones. */
async function clearOpenReminders(
  matches: (host: string) => boolean = () => true,
) {
  const tabs = await browser.tabs.query({ url: allSites.origins });
  await Promise.all(
    tabs.map((tab) =>
      tab.id === undefined || !tab.url || !matches(new URL(tab.url).hostname)
        ? undefined
        : browser.tabs
            .sendMessage(
              tab.id,
              { type: "remove-form-reminder", all: true },
              { frameId: 0 },
            )
            .catch(() => {}),
    ),
  );
}

/** Whether the score beside forms is on: the switch and site access. */
async function formScoreSettings() {
  const [stored, granted] = await Promise.all([
    browser.storage.local.get([formScoreKey, formScoreSkipKey]),
    browser.permissions.contains(allSites),
  ]);
  return {
    on: stored[formScoreKey] === true && granted,
    skipped: readSkipList(stored[formScoreSkipKey]),
  };
}

/**
 * Earlier versions turned the score on site by site, each with its own site
 * access. Those choices are dropped; the new switch starts off.
 */
async function dropPerSiteOptIns() {
  const stored = await browser.storage.local.get(null);
  const keys = Object.keys(stored).filter((key) =>
    key.startsWith("formScore:"),
  );
  if (!keys.length) return;
  await browser.storage.local.remove(keys);
  if (await browser.permissions.contains(allSites)) return;
  const { origins = [] } = await browser.permissions.getAll();
  const legacy = keys
    .map((key) => "https://" + key.slice("formScore:".length) + "/*")
    .filter((pattern) => origins.includes(pattern));
  if (legacy.length)
    await browser.permissions.remove({ origins: legacy }).catch(() => {});
}

export default defineBackground(() => {
  // A scan that broke off still owes the person their private cookies.
  void restoreBorrowedJar().then(() => resumeWork());
  // DataDeal's report page asks for a browser scan through the bridge
  // content script; the scan runs on an extension page so it can request
  // permissions and open a private window.
  browser.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    const data = message as {
      type?: string;
      domain?: unknown;
      token?: unknown;
    };
    const fromSite =
      !!sender.url &&
      new URL(sender.url).origin === new URL(DATADEAL_REPORT_ORIGIN).origin;
    const fromPopup =
      sender.url === browser.runtime.getURL("/popup.html") ||
      sender.url === browser.runtime.getURL("/options.html");
    // Work mode: whether this browser can run scans, and whether it does.
    if (data?.type === "datadeal-work-status" && (fromSite || fromPopup)) {
      void (async () => {
        // Ready only once the person also agreed to what work mode does,
        // in the extension: the work page then sends them to set it up.
        const permissions =
          (await browser.permissions.contains(browserScanPermissions)) &&
          (await hasWorkConsent());
        // The work page asking means this person wants work mode.
        if (fromSite && !permissions)
          await browser.storage.local.set({ [workSetupKey]: Date.now() });
        const { [workSetupKey]: asked } =
          await browser.storage.local.get(workSetupKey);
        const work = await workStatus();
        return {
          permissions,
          containers: await containersAvailable(),
          privateWindows: await browser.extension.isAllowedIncognitoAccess(),
          work,
          // The extension shows its Allow step only to work-mode users.
          needsPermissions:
            !permissions &&
            (work.on ||
              (typeof asked === "number" && Date.now() - asked < workSetupMs)),
        };
      })().then(respond, () => respond(null));
      return true;
    }
    if (
      data?.type === "datadeal-work-start" &&
      fromSite &&
      typeof data.token === "string"
    ) {
      void startWork(data.token).then(() => respond(true));
      return true;
    }
    // The work page can't ask for extension permissions itself: open the
    // extension's settings, where the browser's prompt shows in a full tab.
    if (data?.type === "datadeal-work-setup" && fromSite) {
      void browser.tabs
        .create({ url: browser.runtime.getURL("/options.html#work") })
        .then(() => respond(true));
      return true;
    }
    if (data?.type === "datadeal-work-stop" && (fromSite || fromPopup)) {
      void stopWork().then(() => respond(true));
      return true;
    }
    if (data?.type !== "datadeal-open-browser-scan") return;
    const domain = siteDomain.safeParse(data.domain);
    const tabId = sender.tab?.id;
    if (
      !domain.success ||
      tabId === undefined ||
      !sender.url ||
      new URL(sender.url).origin !== new URL(DATADEAL_REPORT_ORIGIN).origin
    )
      return;
    void browser.tabs.create({
      url:
        browser.runtime.getURL("/scan.html") +
        "?domain=" +
        encodeURIComponent(domain.data) +
        "&tab=" +
        tabId,
      index: (sender.tab?.index ?? 0) + 1,
    });
  });

  const action = browser.action ?? browser.browserAction;
  const activeUpdates = new Map<number, symbol>();
  const popupResults = new Map<
    number,
    { domain: string; rating: Rating | null }
  >();
  // The icon itself becomes the score: a tile in the grade's color. If the
  // browser refuses a drawn icon, the score shows as a colored badge instead.
  async function changeBadge(
    tabId: number,
    domain: string,
    rating: Rating | null,
  ) {
    await action.setTitle({
      tabId,
      title: rating
        ? `DataDeal · ${domain} · ${rating.score}/100 · ${rating.grade}`
        : "DataDeal",
    });
    if (!rating) {
      await action.setBadgeText({ tabId, text: "" });
      await action.setIcon({
        tabId,
        path: { 16: "/icon/16.png", 32: "/icon/32.png" },
      });
      return;
    }
    try {
      await action.setIcon({ tabId, imageData: scoreIcon(rating) });
      await action.setBadgeText({ tabId, text: "" });
    } catch (error) {
      console.error("DataDeal score icon failed", error);
      await action.setBadgeText({ tabId, text: String(rating.score) });
      await action.setBadgeBackgroundColor({
        tabId,
        color: tileColors[rating.grade],
      });
    }
  }
  browser.tabs.onUpdated.addListener((tabId, change) => {
    if (change.status !== "loading") return;
    activeUpdates.delete(tabId);
    popupResults.delete(tabId);
    // Works even after service-worker suspension and on origins we cannot read.
    void changeBadge(tabId, "", null).catch(() => {});
  });
  browser.tabs.onRemoved.addListener((tabId) => {
    activeUpdates.delete(tabId);
    popupResults.delete(tabId);
  });

  // The rating on the icon for every site. The list of published ratings is
  // downloaded and matched here, so the sites a person visits never leave
  // the browser.
  let ratings: Promise<Map<string, Rating>> | undefined;
  let ratingsFetchedAt = 0;
  function ratingList() {
    if (!ratings || Date.now() - ratingsFetchedAt > 6 * 3600_000) {
      ratingsFetchedAt = Date.now();
      const stored = browser.storage.local.get("ratingList").then(
        ({ ratingList }) =>
          ratingList as
            | {
                fetchedAt: number;
                sites: { domain: string; score: number; grade: string }[];
              }
            | undefined,
      );
      ratings = stored.then(async (saved) => {
        let sites = saved?.sites;
        if (!saved || Date.now() - saved.fetchedAt > 6 * 3600_000) {
          try {
            const response = await fetch(
              DATADEAL_REPORT_ORIGIN + "/api/v1/ratings",
              {
                credentials: "omit",
                redirect: "error",
                referrerPolicy: "no-referrer",
                signal: AbortSignal.timeout(10_000),
              },
            );
            if (!response.ok) throw Error("Ratings unavailable");
            sites = ((await response.json()) as { sites: typeof sites }).sites;
            await browser.storage.local.set({
              ratingList: { fetchedAt: Date.now(), sites },
            });
          } catch {
            // Keep the saved list; try again on a later page load.
            ratingsFetchedAt = 0;
          }
        }
        return new Map(
          (sites ?? []).flatMap((site) =>
            Number.isInteger(site.score) &&
            Object.hasOwn(gradeColors, site.grade)
              ? [
                  [
                    site.domain,
                    { score: site.score, grade: site.grade as Rating["grade"] },
                  ] as const,
                ]
              : [],
          ),
        );
      });
    }
    return ratings;
  }
  async function showListedRating(tabId: number, url: string | undefined) {
    if (!url || !/^https?:/.test(url)) return;
    const host = new URL(url).hostname.replace(/^www\./, "");
    const site = getDomain(host) ?? host;
    const list = await ratingList();
    const domain = list.has(host) ? host : site;
    const rating = list.get(domain);
    if (!rating) return;
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    // Private tabs too: the list is matched here and nothing is sent.
    if (!tab || tab.url !== url) return;
    popupResults.set(tabId, { domain, rating });
    await changeBadge(tabId, domain, rating);
  }
  browser.tabs.onUpdated.addListener((tabId, change, tab) => {
    if (change.status === "complete")
      void showListedRating(tabId, tab.url).catch(() => {});
  });

  async function scoreSite(url: string | undefined) {
    const site = reminderSite(url);
    if (!site) return;
    const settings = await formScoreSettings();
    if (settings.on && !isSkipped(site.host, settings.skipped)) return site;
  }
  async function loadSiteRating(tabId: number, url: string) {
    const site = await scoreSite(url);
    if (!site) return null;
    // Never inside a scan: the page must stay as a visitor sees it.
    const opened = await browser.tabs.get(tabId);
    if (opened.incognito || (await isScanWindow(opened.windowId))) return null;
    const update = Symbol();
    activeUpdates.set(tabId, update);
    let rating: Rating | null = null;
    let unavailable = false;
    try {
      // Only the registrable domain leaves the browser.
      const response = await fetch(
        DATADEAL_REPORT_ORIGIN +
          "/api/v1/domains/" +
          encodeURIComponent(site.domain),
        {
          credentials: "omit",
          redirect: "error",
          referrerPolicy: "no-referrer",
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!response.ok) throw Error("Report unavailable");
      const result = domainLookup.parse(await response.json());
      if (result.domain !== site.domain) throw Error("Domain mismatch");
      rating = publishedRating(result.report);
    } catch {
      unavailable = true;
    }
    const tab = await browser.tabs.get(tabId);
    if (tab.incognito || (await scoreSite(tab.url))?.id !== site.id)
      return null;
    if (activeUpdates.get(tabId) !== update) {
      const latest = popupResults.get(tabId);
      return latest?.domain === site.domain
        ? { id: site.id, ...latest, unavailable: false }
        : null;
    }
    await changeBadge(tabId, site.domain, rating);
    return { id: site.id, domain: site.domain, rating, unavailable };
  }
  // A permission prompt can close the page that asked. The background
  // context owns the durable registration independently of that page.
  let pending = Promise.resolve();
  function synchronize(refreshOpen = false) {
    const update = pending.then(async () => {
      const { on, skipped } = await formScoreSettings();
      const registered = await browser.scripting.getRegisteredContentScripts();
      // Per-site scripts from earlier versions, and this one when it is off.
      const obsolete = registered.filter(
        ({ id }) =>
          id.startsWith("form-reminder-") || (!on && id === formScoreScript),
      );
      if (obsolete.length) {
        await browser.scripting.unregisterContentScripts({
          ids: obsolete.map((row) => row.id),
        });
        await clearOpenReminders();
      }
      if (!on) return;
      const current = registered.find((row) => row.id === formScoreScript);
      const excludeMatches = skipPatterns(skipped);
      const changed =
        !current ||
        JSON.stringify(current.excludeMatches ?? []) !==
          JSON.stringify(excludeMatches);
      if (changed) {
        if (current)
          await browser.scripting.unregisterContentScripts({
            ids: [formScoreScript],
          });
        await browser.scripting.registerContentScripts([
          {
            id: formScoreScript,
            matches: allSites.origins,
            ...(excludeMatches.length && { excludeMatches }),
            js: [script],
            runAt: "document_idle",
            allFrames: false,
          },
        ]);
        await clearOpenReminders((host) => isSkipped(host, skipped));
      }
      // Pages already open get the score without a reload.
      if (!changed && !refreshOpen) return;
      const tabs = await browser.tabs.query({ url: allSites.origins });
      await Promise.all(
        tabs.map((tab) =>
          tab.id === undefined ||
          tab.incognito ||
          !reminderSite(tab.url) ||
          isSkipped(new URL(tab.url!).hostname, skipped)
            ? undefined
            : browser.scripting
                .executeScript({
                  target: { tabId: tab.id },
                  files: [script],
                })
                .catch(() => {}),
        ),
      );
    });
    pending = update.catch(() =>
      console.warn("DataDeal could not update form reminders."),
    );
    return update;
  }
  browser.permissions.onAdded.addListener(() => synchronize());
  browser.storage.onChanged.addListener((changes, area) => {
    if (
      area === "local" &&
      (formScoreKey in changes || formScoreSkipKey in changes)
    )
      void synchronize();
  });
  browser.permissions.onRemoved.addListener(({ origins = [] }) => {
    // Without site access the switch is off. Unregistering only affects
    // future documents, so open scores are cleared as well.
    if (origins.some((origin) => allSites.origins.includes(origin))) {
      void clearOpenReminders().catch(() => {});
      void browser.storage.local.remove(formScoreKey).catch(() => {});
    }
    return synchronize();
  });
  browser.runtime.onInstalled.addListener(() =>
    dropPerSiteOptIns()
      .catch(() => {})
      .then(() => synchronize(true)),
  );
  browser.runtime.onStartup.addListener(() => synchronize(true));
  browser.runtime.onMessage.addListener((message, sender, respond) => {
    if (
      message?.type === "form-reminder-permitted" &&
      sender.tab &&
      !sender.tab.incognito &&
      sender.frameId === 0
    ) {
      if (sender.tab.id !== undefined && sender.url) {
        void loadSiteRating(sender.tab.id, sender.url)
          .then(respond)
          .catch(() => respond(null));
        return true;
      }
    }
    if (
      message?.type === "popup-report-score" &&
      sender.url === browser.runtime.getURL("/popup.html") &&
      Number.isInteger(message.tabId) &&
      typeof message.domain === "string"
    ) {
      const { tabId, domain, rating } = message as {
        tabId: number;
        domain: string;
        rating: Rating | null;
      };
      const update = Symbol();
      activeUpdates.set(tabId, update);
      void browser.tabs
        .get(tabId)
        .then(async (tab) => {
          if (!tab.url || activeUpdates.get(tabId) !== update) return;
          const url = new URL(tab.url);
          if (
            !["http:", "https:"].includes(url.protocol) ||
            getDomain(url.hostname, { allowPrivateDomains: true }) !== domain
          )
            return;
          popupResults.set(tabId, { domain, rating });
          await changeBadge(tabId, domain, rating);
          await browser.tabs
            .sendMessage(
              tabId,
              { type: "form-score-update", domain, rating },
              { frameId: 0 },
            )
            .catch(() => {});
        })
        .then(() => respond(true))
        .catch(() => respond(false));
      return true;
    }
    if (
      message?.type === "sync-form-reminders" &&
      (sender.url === browser.runtime.getURL("/popup.html") ||
        sender.url === browser.runtime.getURL("/options.html"))
    ) {
      void synchronize()
        .then(() => respond(true))
        .catch(() => respond(false));
      return true;
    }
  });
});
