import {
  acceptAllName,
  knownConsentControls,
  rejectName,
  shortAcceptAllName,
  shortRejectName,
  subscriptionName,
} from "./consent";

/**
 * Cookie banner capture (docs/consent-banner-analysis.md): structured data,
 * never a screenshot. The page functions here run inside the scanned page
 * (Playwright evaluate or extension executeScript) and must stay
 * self-contained: no imports, no outer variables.
 */

export const settingsName =
  /^(?:settings|preferences|customi[sz]e|manage(?: (?:options|preferences|cookies))?|more options|show purposes|options|einstellungen|cookie[- ]einstellungen|individuelle einstellungen|datenschutz-?einstellungen|anpassen|mehr optionen|optionen|zwecke anzeigen|details anzeigen|weitere optionen|mehr informationen|einstellungen (?:verwalten|anpassen)|privacy settings)\b/i;
export const saveName =
  /^(?:save|confirm|save (?:settings|preferences|choices|my choices|and exit|& exit)|confirm (?:my )?choices|speichern|auswahl (?:speichern|bestätigen)|einstellungen speichern|bestätigen|speichern und (?:schließen|beenden|verlassen)|(?:meine )?auswahl übernehmen)$/i;
export const closeName = /^(?:close|schließen|×|✕|x)$/i;
/** A link or button that reopens the cookie choice later. */
export const reopenName =
  /(?:cookie[- ]?(?:einstellungen|settings|preferences|präferenzen|verwalten|manager)|(?:manage|change) (?:cookies|consent|privacy)|privacy[- ]?(?:settings|manager|preferences|center|centre|einstellungen)|datenschutz-?(?:einstellungen|manager|center)|einwilligung(?:en)? (?:ändern|widerrufen|verwalten)|widerruf(?:en)?\b.*(?:tracking|cookies|einwilligung)|consent (?:settings|preferences|manager)|cookies? (?:&|und) tracking|tracking-?einstellungen|your privacy choices|do not sell)/i;

export type BannerPatterns = {
  accept: string;
  acceptShort: string;
  reject: string;
  rejectShort: string;
  subscription: string;
  settings: string;
  save: string;
  close: string;
  knownAccept: string;
  knownReject: string;
};

export function bannerPatterns(): BannerPatterns {
  return {
    accept: acceptAllName.source,
    acceptShort: shortAcceptAllName.source,
    reject: rejectName.source,
    rejectShort: shortRejectName.source,
    subscription: subscriptionName.source,
    settings: settingsName.source,
    save: saveName.source,
    close: closeName.source,
    knownAccept: knownConsentControls.accepted,
    knownReject: knownConsentControls.rejected,
  };
}

export type CapturedBanner = {
  placement: "bottom" | "top" | "center" | "corner" | "inline";
  box: { x: number; y: number; w: number; h: number };
  blocksPage: boolean;
  heading?: string;
  text: string;
  textAlign?: "left" | "center" | "right";
  background?: string;
  controls: Array<{
    label: string;
    role:
      | "accept_all"
      | "reject_all"
      | "settings"
      | "save_choices"
      | "subscribe"
      | "close"
      | "other";
    element: "button" | "link";
    /** How sure the role is: matched a platform ID, a label pattern, or both. */
    sources: number;
    box: { x: number; y: number; w: number; h: number };
    background?: string;
    color?: string;
    contrast?: number;
    fontSize?: number;
  }>;
};

/**
 * Finds the cookie banner in this frame and describes it. Inside a consent
 * platform's own iframe, the frame itself is the banner.
 */
export function captureBannerInFrame(p: BannerPatterns): CapturedBanner | null {
  const consentText =
    /\b(?:cookies?|consent|tracking|einwilligung|datenschutz|privacy|zustimm|werbung)/i;
  const re = (source: string) => new RegExp(source, "i");
  const [accept, acceptShort, reject, rejectShort] = [
    p.accept,
    p.acceptShort,
    p.reject,
    p.rejectShort,
  ].map(re);
  const [subscription, settings, save, close] = [
    p.subscription,
    p.settings,
    p.save,
    p.close,
  ].map(re);
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  const share = (n: number, of: number) =>
    Math.min(1, Math.max(0, Math.round((n / of) * 1000) / 1000));
  const boxOf = (element: Element) => {
    const r = element.getBoundingClientRect();
    return {
      x: share(r.left, vw),
      y: share(r.top, vh),
      w: share(r.width, vw),
      h: share(r.height, vh),
    };
  };
  const visible = (element: Element) => {
    const r = element.getBoundingClientRect();
    const s = getComputedStyle(element);
    return (
      r.width > 0 &&
      r.height > 0 &&
      s.visibility !== "hidden" &&
      s.display !== "none" &&
      Number(s.opacity) > 0.1
    );
  };
  const label = (element: Element) =>
    (
      element.getAttribute("aria-label") ||
      element
        .getAttribute("aria-labelledby")
        ?.split(/\s+/)
        .map((id) => document.getElementById(id)?.innerText ?? "")
        .join(" ") ||
      (element as HTMLElement).innerText ||
      (element as HTMLInputElement).value ||
      element.getAttribute("title") ||
      ""
    )
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
  // The colour behind an element: its own, or the first opaque ancestor's.
  // Modern CSS reports oklch(), lab() or color(srgb …); paint it once to
  // read it back as plain rgb()/rgba(), which the report and contrast use.
  const paint = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  const toRgb = (color?: string): string | undefined => {
    if (!color || color === "transparent") return undefined;
    if (/^rgba?\(\d+,\s*\d+,\s*\d+(,\s*[\d.]+)?\)$/.test(color)) return color;
    if (!paint) return undefined;
    paint.clearRect(0, 0, 1, 1);
    paint.fillStyle = "#000";
    paint.fillStyle = color;
    paint.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
    if (a === 0) return undefined;
    return a === 255
      ? `rgb(${r}, ${g}, ${b})`
      : `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 100) / 100})`;
  };
  const backgroundOf = (element: Element | null): string | undefined => {
    for (let node = element; node; node = node.parentElement) {
      const color = toRgb(getComputedStyle(node).backgroundColor);
      const alpha = color?.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1];
      if (color && (!alpha || Number(alpha) > 0.5)) return color;
    }
    return undefined;
  };
  const luminance = (color?: string) => {
    const c = color?.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!c) return undefined;
    const [r, g, b] = c.slice(1, 4).map((v) => {
      const x = Number(v) / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrastOf = (fg?: string, bg?: string) => {
    const a = luminance(fg);
    const b = luminance(bg);
    if (a === undefined || b === undefined) return undefined;
    return (
      Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10
    );
  };

  const inFrame = window !== window.top;
  const candidates = inFrame
    ? [document.body]
    : Array.from(document.querySelectorAll("body *")).filter((element) => {
        const role = element.getAttribute("role");
        const position = getComputedStyle(element).position;
        return (
          (element.tagName === "DIALOG" ||
            role === "dialog" ||
            role === "alertdialog" ||
            element.getAttribute("aria-modal") === "true" ||
            position === "fixed" ||
            position === "sticky") &&
          visible(element)
        );
      });
  for (const panel of candidates) {
    if (!panel) continue;
    const text = ((panel as HTMLElement).innerText ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text || text.length > 6000 || !consentText.test(text)) continue;
    const elements = Array.from(
      panel.querySelectorAll(
        'button, [role="button"], a[href], input[type="button"], input[type="submit"]',
      ),
    ).filter(visible);
    if (!elements.length) continue;
    const controls = elements.slice(0, 12).flatMap((element) => {
      const name = label(element);
      if (!name) return [];
      // What the visitor reads on the control; the accessible name can add
      // hidden hints such as "opens the settings dialog".
      const shown =
        ((element as HTMLElement).innerText || "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 80) || name;
      const known = {
        accept: element.matches(p.knownAccept),
        reject: element.matches(p.knownReject),
      };
      const named = {
        accept: accept.test(name) || acceptShort.test(name),
        reject: reject.test(name) || rejectShort.test(name),
      };
      const role =
        known.accept || named.accept
          ? "accept_all"
          : known.reject || named.reject
            ? "reject_all"
            : subscription.test(name)
              ? "subscribe"
              : save.test(name)
                ? "save_choices"
                : settings.test(name)
                  ? "settings"
                  : close.test(name)
                    ? "close"
                    : "other";
      const sources =
        role === "accept_all"
          ? Number(known.accept) + Number(named.accept)
          : role === "reject_all"
            ? Number(known.reject) + Number(named.reject)
            : 1;
      const style = getComputedStyle(element);
      const background = backgroundOf(element);
      const isLink =
        element.tagName === "A" &&
        !element.getAttribute("role") &&
        (background === backgroundOf(element.parentElement) ||
          style.textDecorationLine.includes("underline"));
      return [
        {
          label: shown,
          role: role as CapturedBanner["controls"][number]["role"],
          element: (isLink ? "link" : "button") as "link" | "button",
          sources,
          box: boxOf(element),
          background,
          color: toRgb(style.color),
          contrast: contrastOf(toRgb(style.color), background),
          fontSize: Number.parseFloat(style.fontSize) || undefined,
        },
      ];
    });
    if (!controls.some((c) => c.role !== "other")) continue;
    const box = boxOf(panel);
    const placement: CapturedBanner["placement"] = inFrame
      ? "center"
      : box.w > 0.8 && box.y + box.h > 0.92
        ? "bottom"
        : box.w > 0.8 && box.y < 0.05
          ? "top"
          : box.w < 0.5 && (box.x < 0.05 || box.x + box.w > 0.95)
            ? "corner"
            : box.x > 0.1 && box.x + box.w < 0.9
              ? "center"
              : "inline";
    const heading = panel.querySelector(
      "h1, h2, h3, h4, [role='heading']",
    ) as HTMLElement | null;
    const align = getComputedStyle(
      heading ??
        (Array.from(panel.querySelectorAll("p, div")).find(
          (node) => ((node as HTMLElement).innerText ?? "").length > 80,
        ) as HTMLElement | undefined) ??
        panel,
    ).textAlign;
    return {
      placement,
      box,
      textAlign:
        align === "center"
          ? ("center" as const)
          : align === "right" || align === "end"
            ? ("right" as const)
            : ("left" as const),
      blocksPage:
        getComputedStyle(document.body).overflow === "hidden" ||
        getComputedStyle(document.documentElement).overflow === "hidden" ||
        (box.w > 0.95 && box.h > 0.9),
      heading: heading?.innerText.trim().slice(0, 160) || undefined,
      text: text.slice(0, 600),
      background: backgroundOf(panel),
      controls,
    };
  }
  return null;
}

/** Optional purpose toggles in this frame (the settings layer). */
export function togglesInFrame(): {
  total: number;
  preTicked: number;
  legitimateInterest: number;
} {
  const visible = (element: Element) => {
    const r = element.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const toggles = Array.from(
    document.querySelectorAll(
      'input[type="checkbox"], [role="switch"], [role="checkbox"]',
    ),
  ).filter((element) => {
    if (!visible(element) && !visible(element.parentElement ?? element))
      return false;
    // Locked "strictly necessary" switches are not choices.
    return !(
      (element as HTMLInputElement).disabled ||
      element.getAttribute("aria-disabled") === "true"
    );
  });
  const on = (element: Element) =>
    (element as HTMLInputElement).checked ||
    element.getAttribute("aria-checked") === "true";
  const legitimate = /legitimate interest|berechtigt(?:es|en) interesse/i;
  return {
    total: toggles.length,
    preTicked: toggles.filter(on).length,
    legitimateInterest: toggles.filter(
      (element) =>
        on(element) &&
        legitimate.test(
          (element.closest("li, div, label, section") as HTMLElement | null)
            ?.innerText ?? "",
        ),
    ).length,
  };
}

/** Switches every optional toggle off; returns how many it switched. */
export function untickAllInFrame(): number {
  let count = 0;
  for (const element of Array.from(
    document.querySelectorAll(
      'input[type="checkbox"], [role="switch"], [role="checkbox"]',
    ),
  ).slice(0, 200)) {
    const disabled =
      (element as HTMLInputElement).disabled ||
      element.getAttribute("aria-disabled") === "true";
    const on =
      (element as HTMLInputElement).checked ||
      element.getAttribute("aria-checked") === "true";
    if (disabled || !on) continue;
    (element as HTMLElement).click();
    count++;
  }
  return count;
}

/**
 * How the choice can be revisited once the banner is gone (top document):
 * a button that stays on screen, or a link, usually in the footer.
 */
export function changeLaterInFrame(
  reopen: string,
): "persistent" | "footer" | "none" {
  const pattern = new RegExp(reopen, "i");
  const policy = /(?:richtlinie|policy|erklärung|hinweise)$/i;
  const label = (element: Element) =>
    (
      element.getAttribute("aria-label") ||
      (element as HTMLElement).innerText ||
      element.getAttribute("title") ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
  const controls = Array.from(
    document.querySelectorAll('a, button, [role="button"]'),
  ).filter((element) => {
    const text = label(element);
    return (
      (pattern.test(text) && !policy.test(text)) ||
      element.matches(
        "#ot-sdk-btn-floating, .ot-floating-button, #usercentrics-root, #CookiebotWidget, .cky-btn-revisit-wrapper",
      )
    );
  });
  const floating = controls.some((element) => {
    const r = element.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const position = getComputedStyle(node).position;
      if (position === "fixed" || position === "sticky") return true;
    }
    return false;
  });
  if (floating) return "persistent";
  return controls.length ? "footer" : "none";
}

/**
 * What the site recorded through the IAB consent interface, if it has one:
 * purposes consented, and purposes switched on under legitimate interest.
 */
export function tcfConsentInFrame(): Promise<{
  purposes: number;
  legitimateInterest: number;
} | null> {
  const api = (
    window as unknown as {
      __tcfapi?: (
        command: string,
        version: number,
        callback: (data: unknown, success: boolean) => void,
      ) => void;
    }
  ).__tcfapi;
  if (typeof api !== "function") return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 1500);
    try {
      api("getTCData", 2, (data, success) => {
        clearTimeout(timer);
        const tc = data as {
          purpose?: {
            consents?: Record<string, boolean>;
            legitimateInterests?: Record<string, boolean>;
          };
        } | null;
        if (!success || !tc) return resolve(null);
        const count = (record?: Record<string, boolean>) =>
          Object.values(record ?? {}).filter(Boolean).length;
        resolve({
          purposes: count(tc.purpose?.consents),
          legitimateInterest: count(tc.purpose?.legitimateInterests),
        });
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

/** The consent platform, and what it files as strictly necessary. */
export function platformInFrame(): {
  platform?: string;
  tcf: boolean;
  declaredEssential?: string[];
} {
  const w = window as unknown as Record<string, unknown>;
  const tcf = typeof w.__tcfapi === "function";
  const oneTrust = w.OneTrust as
    | {
        GetDomainData?: () => {
          Groups?: Array<{
            OptanonGroupId?: string;
            GroupName?: string;
            Cookies?: Array<{ Name?: string }>;
            Hosts?: Array<{ Cookies?: Array<{ Name?: string }> }>;
          }>;
        };
      }
    | undefined;
  if (oneTrust?.GetDomainData) {
    try {
      const groups = oneTrust.GetDomainData().Groups ?? [];
      const necessary = groups.filter(
        (group) =>
          group.OptanonGroupId === "C0001" ||
          /necessary|notwendig|erforderlich|essenziell|essential/i.test(
            group.GroupName ?? "",
          ),
      );
      const names = necessary.flatMap((group) => [
        ...(group.Cookies ?? []).map((c) => c.Name),
        ...(group.Hosts ?? []).flatMap((host) =>
          (host.Cookies ?? []).map((c) => c.Name),
        ),
      ]);
      return {
        platform: "OneTrust",
        tcf,
        declaredEssential: Array.from(
          new Set(names.filter((n): n is string => Boolean(n))),
        ).slice(0, 200),
      };
    } catch {
      return { platform: "OneTrust", tcf };
    }
  }
  const platform = w._sp_
    ? "Sourcepoint"
    : w.Didomi
      ? "Didomi"
      : w.UC_UI
        ? "Usercentrics"
        : w.Cookiebot
          ? "Cookiebot"
          : w.cmp_id || w.__cmp
            ? "consentmanager"
            : undefined;
  return { ...(platform && { platform }), tcf };
}
