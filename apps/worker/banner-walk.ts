import type { Frame, Locator, Page } from "playwright";
import { setTimeout as delay } from "node:timers/promises";
import {
  bannerPatterns,
  captureBannerInFrame,
  changeLaterInFrame,
  platformInFrame,
  reopenName,
  saveName,
  settingsName,
  tcfConsentInFrame,
  togglesInFrame,
  untickAllInFrame,
  type CapturedBanner,
} from "@datadeal/collector/consent-banner";
import {
  knownConsentControls,
  rejectName,
  shortRejectName,
} from "@datadeal/collector/consent";
import type { ConsentBanner, RejectPath } from "@datadeal/contracts";
import { inPage } from "./in-page";

/** The banner as captured on the first visit, before any choice. */
export type BannerCapture = CapturedBanner & {
  platform?: string;
  tcf: boolean;
  declaredEssential?: string[];
  consentedBeforeChoice?: number;
};

async function frameShare(page: Page, frame: Frame) {
  const element = await frame.frameElement().catch(() => undefined);
  const box = await element?.boundingBox().catch(() => null);
  await element?.dispose();
  const viewport = page.viewportSize();
  if (!box || !viewport) return undefined;
  const share = (n: number, of: number) =>
    Math.min(1, Math.max(0, Math.round((n / of) * 1000) / 1000));
  return {
    x: share(box.x, viewport.width),
    y: share(box.y, viewport.height),
    w: share(box.width, viewport.width),
    h: share(box.height, viewport.height),
  };
}

/** Finds and describes the banner across the page's frames. */
export async function captureBanner(
  page: Page,
): Promise<BannerCapture | undefined> {
  // Banners appear once their script has loaded: wait up to five seconds.
  const deadline = performance.now() + 5000;
  do {
    const found = await captureOnce(page);
    if (found) return found;
    await delay(250);
  } while (performance.now() < deadline);
  return undefined;
}

async function captureOnce(page: Page): Promise<BannerCapture | undefined> {
  const patterns = bannerPatterns();
  for (const frame of page.frames()) {
    const found = await inPage(frame, captureBannerInFrame, patterns).catch(
      () => null,
    );
    if (!found) continue;
    // Inside a consent platform's iframe, the iframe is the banner's box.
    if (frame !== page.mainFrame()) {
      const box = await frameShare(page, frame);
      if (box) found.box = box;
    }
    const platform = await inPage(page.mainFrame(), platformInFrame).catch(
      () => ({ tcf: false }),
    );
    const tcf = await inPage(page.mainFrame(), tcfConsentInFrame).catch(
      () => null,
    );
    return {
      ...found,
      ...platform,
      ...(tcf && { consentedBeforeChoice: tcf.purposes }),
    };
  }
  return undefined;
}

/** Purposes the site recorded as consented, through the IAB interface. */
export async function recordedConsent(page: Page) {
  return inPage(page.mainFrame(), tcfConsentInFrame).catch(() => null);
}

/** How the choice can be revisited once the banner is gone. */
export async function changeLater(page: Page) {
  return inPage(page.mainFrame(), changeLaterInFrame, reopenName.source).catch(
    () => "unknown" as const,
  );
}

async function visibleControl(page: Page, name: RegExp) {
  for (const frame of page.frames()) {
    const control = frame
      .getByRole("button", { name })
      .or(frame.getByRole("link", { name }))
      .filter({ visible: true });
    if ((await control.count().catch(() => 0)) > 0)
      return { control: control.first(), frame };
  }
  return undefined;
}

/** Whether a reject control was identified by two independent signals. */
export async function certainReject(control: Locator) {
  const label =
    (await control.getAttribute("aria-label").catch(() => null)) ??
    (await control.innerText().catch(() => "")) ??
    "";
  const known = await control
    .evaluate(
      (element, selector) => element.matches(selector),
      knownConsentControls.rejected,
    )
    .catch(() => false);
  const named =
    rejectName.test(label.trim()) || shortRejectName.test(label.trim());
  return known && named;
}

export type RejectWalk = {
  path: RejectPath;
  steps: string[];
  toggles?: { total: number; preTicked: number; legitimateInterest: number };
  /** The control to press for the reject visit, if the walk found one. */
  target?: { control: Locator; frame: Frame };
};

/**
 * No "Reject all" on the first layer: open the settings and look there. A
 * reject-all one layer deeper is one extra click. Without one, optional
 * toggles are switched off and the choice saved, so the reject visit can
 * still be measured, but the path counts as "no reject-all".
 */
export async function walkToReject(
  page: Page,
  findReject: () => Promise<{ control: Locator; frame: Frame } | string>,
): Promise<RejectWalk> {
  const settings = await visibleControl(page, settingsName);
  if (!settings) return { path: "unknown", steps: [] };
  const settingsLabel = (await settings.control.innerText().catch(() => ""))
    .trim()
    .slice(0, 80);
  await settings.control.click({ timeout: 2000 }).catch(() => undefined);
  await delay(1500);
  const steps = [settingsLabel || "Settings"];
  const toggleCounts = await Promise.all(
    page.frames().map((frame) =>
      inPage(frame, togglesInFrame).catch(() => ({
        total: 0,
        preTicked: 0,
        legitimateInterest: 0,
      })),
    ),
  );
  const toggles = toggleCounts.reduce(
    (sum, t) => ({
      total: sum.total + t.total,
      preTicked: sum.preTicked + t.preTicked,
      legitimateInterest: sum.legitimateInterest + t.legitimateInterest,
    }),
    { total: 0, preTicked: 0, legitimateInterest: 0 },
  );
  const reject = await findReject();
  if (typeof reject !== "string") {
    const label = (await reject.control.innerText().catch(() => ""))
      .trim()
      .slice(0, 80);
    return {
      path: "second_layer",
      steps: [...steps, label || "Reject all"],
      toggles,
      target: reject,
    };
  }
  const save = await visibleControl(page, saveName);
  if (!save) return { path: "not_followed", steps, toggles };
  const saveLabel = (await save.control.innerText().catch(() => ""))
    .trim()
    .slice(0, 80);
  if (toggles.preTicked === 0)
    // Nothing on: "Save" refuses everything in one more click.
    return {
      path: "second_layer",
      steps: [...steps, saveLabel || "Save"],
      toggles,
      target: save,
    };
  await Promise.all(
    page
      .frames()
      .map((frame) => inPage(frame, untickAllInFrame).catch(() => 0)),
  );
  return {
    path: "no_reject_all",
    steps: [...steps, "Switch optional purposes off", saveLabel || "Save"],
    toggles,
    target: save,
  };
}

/** The report's banner record, from what the three visits learned. */
export function bannerRecord(
  capture: BannerCapture,
  walk: { path: RejectPath; steps: string[]; toggles?: RejectWalk["toggles"] },
  extra: {
    rejectHonoured?: boolean;
    changeLater: ConsentBanner["changeLater"];
  },
): ConsentBanner {
  return {
    ...(capture.platform && { platform: capture.platform }),
    tcf: capture.tcf,
    placement: capture.placement,
    box: capture.box,
    blocksPage: capture.blocksPage,
    ...(capture.heading && { heading: capture.heading }),
    text: capture.text,
    ...(capture.textAlign && { textAlign: capture.textAlign }),
    ...(capture.background && { background: capture.background }),
    controls: capture.controls.map(({ sources: _s, ...control }) => control),
    rejectPath: walk.path,
    rejectSteps: walk.steps,
    ...(walk.toggles && { toggles: walk.toggles }),
    ...(capture.consentedBeforeChoice !== undefined && {
      consentedBeforeChoice: capture.consentedBeforeChoice,
    }),
    ...(extra.rejectHonoured !== undefined && {
      rejectHonoured: extra.rejectHonoured,
    }),
    ...(capture.declaredEssential?.length && {
      declaredEssential: capture.declaredEssential,
    }),
    changeLater: extra.changeLater,
  };
}
