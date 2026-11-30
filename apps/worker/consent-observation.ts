import {
  isAccessInterstitial,
  isBlockPage,
  describeWebStorage,
  inspectWebStorage,
  summarizeBrowserCookies,
  storageInspectionLimit,
  webStorageSummary,
  type BrowserStorageSnapshot,
  scanLanguage,
  type scan,
} from "@datadeal/scanner";
import type {
  Browser,
  BrowserContext,
  Frame,
  Page,
  Response,
} from "playwright";
import { setTimeout as delay } from "node:timers/promises";
import { getDomain, parse } from "tldts";
import { requestFieldCollector } from "./request-fields";
import {
  acceptAllName,
  acceptName,
  consentControlInFrame,
  consentPatterns,
  consentSettleMs,
  knownConsentControls,
  otherConsentControl,
  rejectName,
  shortAcceptAllName,
  shortRejectName,
} from "@datadeal/collector/consent";
import { fingerprintCollector } from "@datadeal/collector/fingerprinting";
import type { ConsentBanner as ConsentBannerRecord } from "@datadeal/contracts";
import {
  bannerRecord,
  captureBanner,
  certainReject,
  changeLater,
  recordedConsent,
  walkToReject,
  type BannerCapture,
  type RejectWalk,
} from "./banner-walk";
import { inPage } from "./in-page";
import type { BrowserFingerprinting } from "@datadeal/contracts";
import { probeFingerprinting, readFingerprinting } from "./fingerprinting";
import {
  isolatedIdentifierMatcher,
  readPermutiveVisitorId,
  type IsolatedIdentifierMatcher,
} from "./identifier-match";

export { consentSettleMs };

/**
 * Many trackers (Plausible, some ad tags) skip browsers that announce
 * automation through navigator.webdriver. Measuring what a real visitor
 * experiences means not announcing it.
 */
export async function asRealVisitor(context: BrowserContext) {
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", {
      configurable: true,
      get: () => false,
    });
  });
}

/** Chromium flags for the same reason as asRealVisitor. */
export const realVisitorLaunchArgs = [
  "--disable-blink-features=AutomationControlled",
];
const scenarios = [
  ["default", null, null],
  ["rejected", rejectName, shortRejectName],
  ["accepted", acceptName, shortAcceptAllName],
] as const;

type ConsentCoverage = NonNullable<
  Awaited<ReturnType<typeof scan>>["consentCoverage"]
>;

export const untestedConsentCoverage: Readonly<ConsentCoverage> = {
  default: "untested",
  rejected: "untested",
  accepted: "untested",
};

async function visibleFrame(frame: Frame) {
  for (
    let ancestor: Frame | null = frame;
    ancestor?.parentFrame();
    ancestor = ancestor.parentFrame()
  ) {
    const element = await ancestor.frameElement();
    try {
      if (!(await element.isVisible())) return false;
    } finally {
      await element.dispose();
    }
  }
  return true;
}

async function isMeasuredDocument(
  page: Page,
  response: Response | null | undefined,
) {
  if (!response?.ok()) return false;
  if (isBlockPage(await page.content().catch(() => ""))) return false;
  return !isAccessInterstitial(
    await page.title(),
    response.headers()["cf-mitigated"],
    (await page
      .locator(
        '#challenge-form, #challenge-stage, script[src*="/cdn-cgi/challenge-platform/"]',
      )
      .count()) > 0,
  );
}

async function findConsentControl(
  page: Page,
  name: RegExp,
  shortName: RegExp,
  known: string,
) {
  const deadline = performance.now() + 4000;
  let ambiguous = false;
  do {
    const matches = await Promise.all(
      page.frames().map(async (frame) => {
        try {
          if (!(await visibleFrame(frame))) return undefined;
          // Short labels also occur in unrelated dialogs (e.g. accepting invitations).
          const cookieText = /\b(?:cookies?|tracking)\b/i;
          const panels = frame
            .locator(
              'dialog, [role="dialog"], [role="alertdialog"], .cmp-banner',
            )
            .or(
              frame.getByRole("region", {
                name: /^(?:we value your privacy|(?:optional )?privacy (?:choices|settings|preferences)|cookie (?:consent|preferences|settings))$/i,
              }),
            );
          const shortControl = panels
            .filter({ has: frame.getByText(cookieText) })
            .or(panels.filter({ hasText: cookieText }))
            .or(frame.getByRole("dialog", { name: cookieText }))
            .or(frame.getByRole("alertdialog", { name: cookieText }))
            .getByRole("button", { name: shortName });
          // Some banners (e.g. recent c15t) are a plain <aside>/<div> with no
          // dialog role. Accept a short label there only inside a compact
          // container that mentions privacy and offers both an accept-type
          // and a reject- or preferences-type control, so an unrelated
          // "Accept all" (invitations, terms) does not qualify.
          const plainPanel = frame
            .locator("aside, section, footer, form, div")
            .filter({
              hasText:
                /\b(?:cookies?|tracking|privacy|datenschutz|einwilligung|consent)\b/i,
            })
            .filter({
              has: frame.getByRole("button", {
                name: /^(?:accept|allow|agree|ok|alle|alles|akzeptieren|zustimmen|einwilligen|einverstanden)\b/i,
              }),
            })
            .filter({
              has: frame.getByRole("button", {
                name: otherConsentControl,
              }),
            })
            .filter({ hasNot: frame.locator("main, article, nav, header") })
            .getByRole("button", { name: shortName });
          const control = frame
            .getByRole("button", { name })
            .or(frame.locator(known))
            .or(shortControl)
            .or(plainPanel)
            .filter({ visible: true });
          const count = await control.count();
          return count ? { count, control, frame } : undefined;
        } catch (error) {
          if (!frame.isDetached()) throw error;
          return undefined;
        }
      }),
    );
    const candidates = matches.filter((match) => match !== undefined);
    if (candidates.length === 1 && candidates[0].count === 1)
      return candidates[0];
    ambiguous ||= candidates.length > 0;
    await delay(100);
  } while (performance.now() < deadline);
  return ambiguous
    ? ("inconclusive" as const)
    : ("control_unavailable" as const);
}

/**
 * A consent banner as a visitor sees it: a visible dialog or pinned panel
 * that talks about cookies or consent and has buttons. Recorded so a missed
 * banner can be investigated.
 */
export type ConsentBanner = {
  frameUrl: string;
  text: string;
  buttons: string[];
};

/** The banner hint for scan-problem reports (runs in the page). */
function bannerHintInFrame(): { text: string; buttons: string[] } | undefined {
  const consentText =
    /\b(?:cookies?|consent|tracking|einwilligung|datenschutz|privacy|zustimm)/i;
  const visible = (element: Element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      box.width > 0 &&
      box.height > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none"
    );
  };
  const label = (element: Element) =>
    (
      element.getAttribute("aria-label") ||
      (element as HTMLElement).innerText ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
  const panels = Array.from(document.querySelectorAll("body *")).filter(
    (element) => {
      const role = element.getAttribute("role");
      const position = getComputedStyle(element).position;
      return (
        (element.tagName === "DIALOG" ||
          role === "dialog" ||
          role === "alertdialog" ||
          position === "fixed" ||
          position === "sticky") &&
        visible(element)
      );
    },
  );
  for (const panel of panels) {
    const text = ((panel as HTMLElement).innerText ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text || text.length > 4000 || !consentText.test(text)) continue;
    const buttons = Array.from(
      panel.querySelectorAll(
        'button, [role="button"], a, input[type="button"], input[type="submit"]',
      ),
    )
      .filter(visible)
      .map(label)
      .filter(Boolean);
    if (buttons.length)
      return { text: text.slice(0, 400), buttons: buttons.slice(0, 12) };
  }
  return undefined;
}

async function consentBanner(page: Page): Promise<ConsentBanner | undefined> {
  for (const frame of page.frames()) {
    const found = await inPage(frame, bannerHintInFrame).catch(() => undefined);
    if (found) return { frameUrl: frame.url(), ...found };
  }
  return undefined;
}

/**
 * "Pay or accept": no reject button, but a subscription offered in the
 * consent banner as the alternative to accepting.
 */
async function offersSubscription(page: Page) {
  const counts = await Promise.all(
    page.frames().map((frame) =>
      inPage(frame, consentControlInFrame, {
        ...consentPatterns("rejected"),
        mode: "subscription" as const,
      }).catch(() => 0),
    ),
  );
  return counts.some((count) => count > 0);
}

export async function observeConsent(browser: Browser, homepage: URL) {
  return (await observeConsentWithCoverage(browser, homepage)).observations;
}

async function storageSnapshot(
  context: BrowserContext,
  page: Page,
  homepage: URL,
  matcher?: IsolatedIdentifierMatcher,
  atEnd = false,
): Promise<BrowserStorageSnapshot> {
  const [cookies, web, visitor] = await Promise.all([
    context.cookies().then((rows) => {
      if (matcher) {
        for (const cookie of rows.slice(0, storageInspectionLimit)) {
          const hostname = cookie.domain.replace(/^\./, "");
          if (
            homepage.hostname !== hostname &&
            !(
              cookie.domain.startsWith(".") &&
              homepage.hostname.endsWith("." + hostname)
            )
          )
            continue;
          if (cookie.httpOnly) continue;
          if (cookie.name === "_fbp")
            matcher.sample("fbp_cookie", cookie.value, atEnd);
          if (cookie.name === "permutive-id")
            matcher.sample("permutive_cookie", cookie.value, atEnd);
        }
      }
      return summarizeBrowserCookies(rows, homepage);
    }),
    page
      .evaluate(inspectWebStorage, {
        expectedOrigin: homepage.origin,
        limit: storageInspectionLimit,
      })
      .then(
        (inspection) =>
          webStorageSummary.safeParse(describeWebStorage(inspection)).data,
      )
      .catch(() => undefined),
    matcher
      ? page
          .evaluate(readPermutiveVisitorId, homepage.origin)
          .catch(() => undefined)
      : undefined,
  ]);
  if (visitor && web?.local.categories.includes("permutive_visitor_id"))
    matcher?.sample("permutive_local", visitor, atEnd);
  return { cookies, web };
}

export async function observeConsentWithCoverage(
  browser: Browser,
  homepage: URL,
  sampleOnSite?: URL,
  compareIdentifiers = false,
) {
  const homeDomain = getDomain(homepage.hostname, {
    allowPrivateDomains: true,
  });
  const observations: Array<{
    scenario: (typeof scenarios)[number][0];
    visitedUrl: string;
    requests: number;
    cookies: number;
    storage?: { localEntries: number; sessionEntries: number };
    storageSummary: {
      beforeChoice?: BrowserStorageSnapshot;
      end: BrowserStorageSnapshot;
    };
    freshContext: true;
    capture: {
      navigationStartedAt: string;
      beforeChoiceSnapshotAt?: string;
      endSnapshotAt: string;
      settleMs: number;
      identifierComparisonEnabled: boolean;
    };
    externalDomains: string[];
    responseDomains: string[];
    domainActivity: {
      domain: string;
      requests: number;
      beforeChoice: number;
    }[];
    network: ReturnType<ReturnType<typeof requestFieldCollector>["results"]>;
    requestInspection: {
      examined: number;
      matched: number;
      limitReached: boolean;
    };
    afterChoice?: {
      requests: number;
      externalDomains: string[];
      acceptedAll?: boolean;
    };
    fingerprinting: BrowserFingerprinting;
  }> = [];
  const coverage = { ...untestedConsentCoverage };
  let banner: ConsentBanner | undefined;
  // The full banner analysis runs on the homepage only.
  const analyseBanner = !sampleOnSite;
  let capture: BannerCapture | undefined;
  let walk: Pick<RejectWalk, "path" | "steps" | "toggles"> = {
    path: "unknown",
    steps: [],
  };
  let rejectHonoured: boolean | undefined;
  let rejectCertain = false;
  let revisit: ConsentBannerRecord["changeLater"] = "unknown";

  for (const [scenario, choice, shortName] of scenarios) {
    if (!browser.isConnected()) break;
    coverage[scenario] = "inconclusive";
    let context: BrowserContext | undefined;
    const matcher = compareIdentifiers
      ? isolatedIdentifierMatcher()
      : undefined;
    try {
      context = await browser.newContext({
        locale: scanLanguage,
        extraHTTPHeaders: { "Accept-Language": scanLanguage },
        acceptDownloads: false,
        serviceWorkers: "block",
      });
      await asRealVisitor(context);
      await probeFingerprinting(context);
      const page = await context.newPage();
      let latestDocument: Response | undefined;
      page.on("response", (response) => {
        if (
          response.request().isNavigationRequest() &&
          response.frame() === page.mainFrame()
        )
          latestDocument = response;
      });
      let requests = 0;
      let choiceStart: number | undefined;
      let acceptedAll: boolean | undefined;
      let beforeChoice: BrowserStorageSnapshot | undefined;
      let beforeChoiceSnapshotAt: string | undefined;
      const externalDomains = new Set<string>();
      const responseDomains = new Set<string>();
      const afterChoiceDomains = new Set<string>();
      const activity = new Map<
        string,
        { requests: number; beforeChoice: number }
      >();
      const network = requestFieldCollector(homepage, matcher);
      const fingerprint = fingerprintCollector(homepage);
      context.on("request", (request) => {
        if (!/^https?:/.test(request.url())) return;
        requests++;
        const phase =
          choiceStart === undefined ? "before_choice" : "after_choice";
        network.request(request, phase);
        fingerprint.request(request.url(), phase);
        const target = parse(request.url(), { allowPrivateDomains: true });
        if (
          (target.isIcann || target.isPrivate) &&
          target.domain &&
          target.domain !== homeDomain
        ) {
          if (externalDomains.size < 20) externalDomains.add(target.domain);
          if (externalDomains.has(target.domain)) {
            const counts = activity.get(target.domain) ?? {
              requests: 0,
              beforeChoice: 0,
            };
            counts.requests++;
            if (choiceStart === undefined) counts.beforeChoice++;
            activity.set(target.domain, counts);
          }
          if (choiceStart !== undefined && afterChoiceDomains.size < 20)
            afterChoiceDomains.add(target.domain);
        }
      });
      context.on("response", (response) => {
        network.response(response.request());
        const target = getDomain(response.url(), { allowPrivateDomains: true });
        if (target && externalDomains.has(target)) responseDomains.add(target);
      });
      const navigationStartedAt = new Date().toISOString();
      const response = await page.goto(homepage.href, {
        waitUntil: "domcontentloaded",
        timeout: 4000,
      });
      if (
        !response?.ok() ||
        new URL(page.url()).origin !== homepage.origin ||
        !(await isMeasuredDocument(page, response))
      )
        continue;
      if (
        sampleOnSite &&
        (!/^text\/html\b/i.test(response.headers()["content-type"] ?? "") ||
          new URL(page.url()).pathname === sampleOnSite.pathname)
      )
        continue;

      if (choice) {
        const find = () =>
          findConsentControl(
            page,
            choice,
            shortName,
            knownConsentControls[scenario],
          );
        let candidate = await find();
        if (scenario === "rejected" && analyseBanner) {
          if (typeof candidate !== "string") {
            walk = {
              path: "first_layer",
              steps: [
                (await candidate.control.innerText().catch(() => ""))
                  .trim()
                  .slice(0, 80) || "Reject all",
              ],
            };
            rejectCertain = await certainReject(candidate.control);
          } else if (candidate === "control_unavailable") {
            if (await offersSubscription(page)) {
              walk = { path: "subscription", steps: [] };
              coverage[scenario] = "subscription_required";
              continue;
            }
            // Not on the first layer: look one layer deeper.
            const walked = await walkToReject(page, find);
            walk = walked;
            // A notice with only OK or close: nothing to refuse with.
            if (
              walked.path === "unknown" &&
              capture &&
              !capture.controls.some((c) =>
                [
                  "reject_all",
                  "settings",
                  "subscribe",
                  "save_choices",
                ].includes(c.role),
              )
            )
              walk = { path: "no_choice", steps: [] };
            if (walked.target) {
              candidate = { ...walked.target, count: 1 };
              rejectCertain =
                walked.path === "second_layer" &&
                (await certainReject(walked.target.control));
            }
          }
        }
        if (typeof candidate === "string") {
          coverage[scenario] =
            scenario === "rejected" &&
            candidate === "control_unavailable" &&
            (await offersSubscription(page))
              ? "subscription_required"
              : candidate;
          continue;
        }
        const { control, frame } = candidate;
        await control.click({ timeout: 2000, trial: true });
        if (scenario === "accepted") {
          acceptedAll =
            (await control
              .and(
                frame
                  .getByRole("button", { name: acceptAllName })
                  .or(frame.getByRole("button", { name: shortAcceptAllName }))
                  .or(frame.locator(knownConsentControls.accepted)),
              )
              .count()) === 1;
        }
        beforeChoice = await storageSnapshot(
          context,
          page,
          homepage,
          matcher,
        ).catch(() => undefined);
        if (beforeChoice) beforeChoiceSnapshotAt = new Date().toISOString();
        fingerprint.beforeChoice(await readFingerprinting(page));
        choiceStart = requests;
        await control.click({ timeout: 2000 });
        // Some banners (OneTrust) fade out over a second or more.
        await control
          .waitFor({ state: "hidden", timeout: 5000 })
          .catch((error: unknown) => {
            if (!frame.isDetached()) throw error;
          });
        if (new URL(page.url()).origin !== homepage.origin) continue;
      } else {
        banner ??= await consentBanner(page);
        if (analyseBanner) capture ??= await captureBanner(page);
        beforeChoice = await storageSnapshot(
          context,
          page,
          homepage,
          matcher,
        ).catch(() => undefined);
        if (beforeChoice) beforeChoiceSnapshotAt = new Date().toISOString();
      }

      await delay(consentSettleMs);
      const landed = new URL(page.url());
      if (landed.origin !== homepage.origin) continue;
      if (sampleOnSite && landed.pathname === sampleOnSite.pathname) continue;
      // A choice can make the banner disappear by navigating to an error page.
      // A successful first response does not establish coverage of that final document.
      if (!(await isMeasuredDocument(page, latestDocument))) continue;
      const end = await storageSnapshot(context, page, homepage, matcher, true);
      const endSnapshotAt = new Date().toISOString();
      fingerprint.end(await readFingerprinting(page));
      const sampledAt = new URL(page.url());
      if (
        sampledAt.origin !== landed.origin ||
        sampledAt.pathname !== landed.pathname
      )
        continue;
      if (analyseBanner && scenario === "rejected") {
        // What did the site record after "Reject all"?
        const recorded = await recordedConsent(page);
        if (recorded) {
          const consented = recorded.purposes > 0;
          if (rejectCertain) rejectHonoured = !consented;
          // Not sure we pressed reject: the visit can't count as one.
          else if (consented) continue;
        }
      }
      if (analyseBanner && scenario === "accepted")
        revisit = await changeLater(page);
      const cookies = end.cookies.total;
      const storage = end.web
        ? {
            localEntries: end.web.local.total,
            sessionEntries: end.web.session.total,
          }
        : undefined;
      observations.push({
        scenario,
        visitedUrl: landed.origin + landed.pathname,
        requests,
        cookies,
        storage,
        storageSummary: { beforeChoice, end },
        freshContext: true,
        capture: {
          navigationStartedAt,
          beforeChoiceSnapshotAt,
          endSnapshotAt,
          settleMs: consentSettleMs,
          identifierComparisonEnabled: compareIdentifiers,
        },
        externalDomains: [...externalDomains].sort(),
        responseDomains: [...responseDomains].sort(),
        domainActivity: [...activity]
          .map(([domain, counts]) => ({ domain, ...counts }))
          .sort((a, b) => a.domain.localeCompare(b.domain)),
        network: network.results(),
        requestInspection: network.inspection(),
        afterChoice:
          choiceStart === undefined
            ? undefined
            : {
                requests: requests - choiceStart,
                externalDomains: [...afterChoiceDomains].sort(),
                ...(acceptedAll !== undefined && { acceptedAll }),
              },
        fingerprinting: fingerprint.result(),
      });
      coverage[scenario] = "measured";
    } catch {
      // An interrupted visit provides no consent measurement.
    } finally {
      matcher?.clear();
      await context?.close().catch(() => undefined);
    }
  }

  return {
    observations,
    coverage,
    banner,
    ...(capture && {
      consentBanner: bannerRecord(capture, walk, {
        rejectHonoured,
        changeLater: revisit,
      }),
    }),
  };
}

export async function measureContentPages(
  browser: Browser,
  report: Awaited<ReturnType<typeof scan>>,
  homepage: URL,
  renewLease: () => Promise<boolean>,
  compareIdentifiers = false,
) {
  for (const [index, sample] of (report.pageSample?.pages ?? []).entries()) {
    const requested = new URL(sample.url);
    if (requested.origin !== homepage.origin || !(await renewLease())) break;
    const { coverage, observations } = await observeConsentWithCoverage(
      browser,
      requested,
      homepage,
      compareIdentifiers,
    );
    sample.coverage = coverage;
    for (const { scenario, visitedUrl, ...visit } of observations) {
      const outside = visit.externalDomains.length;
      report.evidence.push({
        id: `browser-page-${index + 1}-${scenario}`,
        kind: "observed_technical",
        consentScenario: scenario,
        url: visitedUrl,
        retrievedAt: new Date().toISOString(),
        scanId: report.id,
        excerpt: `This ${scenario} visit to ${new URL(visitedUrl).pathname} attempted ${visit.requests} HTTP requests and reached out to ${outside === 20 ? "at least " : ""}${outside} outside domains. The isolated browser held ${visit.cookies} cookies at the end. No forms were submitted.`,
        observation: {
          type: "browser_content_page",
          finalPageKnown: true,
          ...visit,
        },
      });
    }
  }
}
