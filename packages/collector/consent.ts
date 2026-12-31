/**
 * Consent-button rules shared by the Playwright worker and the browser
 * extension, so both collectors press the same controls.
 */
/**
 * "Accept additional cookies" is the widest choice on banners that offer no
 * "Accept all" (nhs.uk). With both on the page, the match is ambiguous and
 * nothing is pressed.
 */
export const acceptAllName =
  /^(?:(?:accept|allow) all cookies|alle cookies (?:akzeptieren|erlauben|zulassen)|accept (?:additional|analytics|optional) cookies)$/i;
/**
 * Short accept labels. Only pressed inside a consent banner, since "OK" or
 * "Akzeptieren" also appear in unrelated dialogs.
 */
export const shortAcceptAllName =
  /^(?:(?:accept|allow) all|(?:alle|alles) (?:akzeptieren|erlauben|zulassen)|accept|agree|i agree|ok|okay|got it|accept and continue|consent|akzeptieren|zustimmen|alle zustimmen|allen zustimmen|einverstanden|einwilligen(?: und weiter)?|(?:akzeptieren|zustimmen) und (?:weiter|schließen))$/i;
export const rejectName =
  /^(?:(?:reject|decline) (?:all|optional|additional|analytics) cookies|accept only essential cookies|(?:alle|optionale) cookies ablehnen|nur notwendige cookies)$/i;
export const shortRejectName =
  /^(?:(?:reject|decline) (?:all|optional)|reject|decline|do not consent|nicht einwilligen|(?:alle|alles) ablehnen|ablehnen|einwilligung ablehnen|nur (?:notwendige|erforderliche|essenzielle)(?: cookies)?(?: akzeptieren| zulassen| erlauben)?)$/i;
/**
 * A control that sits next to "Accept all" in a real consent banner: reject,
 * settings and the like. The reject word may come last, as in German
 * ("Optionale Cookies ablehnen").
 */
export const otherConsentControl =
  /^(?:reject|decline|preferences|settings|customi[sz]e|manage|ablehnen|einstellungen|anpassen|nur notwendige|do not consent|nicht einwilligen|optionen verwalten)\b|\b(?:reject|decline|ablehnen)$/i;
export const consentSettleMs = 3000;

/**
 * The paid alternative in a "pay or accept" banner (German news sites in
 * particular): subscribe instead of consenting.
 */
export const subscriptionName =
  /(?:abonnieren|\babo\b|\babo-|werbefrei|ohne werbung|subscribe|subscription|ad-free|without ads)/i;

/**
 * The accept-all and reject-all buttons of the common consent platforms
 * (OneTrust, Didomi, Usercentrics, Cookiebot, Sourcepoint, Google Funding
 * Choices) and of Steam, whatever their label says.
 */
export const knownConsentControls = {
  accepted:
    '#onetrust-accept-btn-handler, #didomi-notice-agree-button, [data-testid="uc-accept-all-button"], #CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll, #CybotCookiebotDialogBodyButtonAccept, button.sp_choice_type_11, .fc-consent-root .fc-cta-consent, #acceptAllButton',
  rejected:
    '#onetrust-reject-all-handler, #didomi-notice-disagree-button, [data-testid="uc-deny-all-button"], #CybotCookiebotDialogBodyButtonDecline, button.sp_choice_type_13, .fc-consent-root .fc-cta-do-not-consent, #rejectAllButton',
} as const;

/**
 * Consent dialogs known by their root element. Their first layer may not say
 * "cookies" (Google Funding Choices asks for "consent to use your personal
 * data"), so a short label inside one counts without that word.
 * consentControlInFrame repeats this selector, since it must stay
 * self-contained.
 */
export const knownConsentRoots = ".fc-consent-root";

export type ConsentChoice = "rejected" | "accepted";

/** Pattern sources for one choice, passed into injected page code. */
export function consentPatterns(choice: ConsentChoice) {
  const [name, short] =
    choice === "accepted"
      ? [acceptAllName, shortAcceptAllName]
      : [rejectName, shortRejectName];
  return {
    name: name.source,
    short: short.source,
    other: otherConsentControl.source,
    known: knownConsentControls[choice],
    subscription: subscriptionName.source,
  };
}

/**
 * Runs inside one frame of the page (extension: scripting.executeScript).
 * Must stay self-contained: no imports, no outer variables.
 *
 * "count" returns how many matching visible controls this frame has;
 * "click" clicks the single match and reports whether it did.
 */
export function consentControlInFrame(input: {
  name: string;
  short: string;
  other: string;
  known: string;
  subscription: string;
  /** "subscription" counts the paid alternative in a pay-or-accept banner. */
  mode: "count" | "click" | "subscription";
}): number {
  const name = new RegExp(input.name, "i");
  const short = new RegExp(input.short, "i");
  const cookieText = /\b(?:cookies?|tracking)\b/i;
  const privacyText =
    /\b(?:cookies?|tracking|privacy|datenschutz|einwilligung|consent)\b/i;
  const acceptType =
    /^(?:accept|allow|agree|ok|consent|alle|alles|akzeptieren|zustimmen|einwilligen|einverstanden)\b/i;
  const otherType = new RegExp(input.other, "i");
  // The accessible name first: aria-label, then aria-labelledby, then the
  // visible text, then the title.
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
      .replace(/\s+/g, " ")
      .trim();
  const visible = (element: Element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      box.width > 0 &&
      box.height > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      Number(style.opacity) > 0
    );
  };
  const buttons = Array.from(
    document.querySelectorAll(
      'button, [role="button"], input[type="button"], input[type="submit"]',
    ),
  ).filter(visible);
  const subscription = new RegExp(input.subscription, "i");
  const inConsentPanel = (element: Element, pairedWith = otherType) => {
    // Known consent dialogs (Google Funding Choices), whatever they say.
    if (element.closest(".fc-consent-root")) return true;
    const panel = element.closest(
      'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], .cmp-banner',
    );
    // A dialog's accessible name often says what it is ("Cookie consent").
    if (
      panel &&
      cookieText.test(
        label(panel) + " " + ((panel as HTMLElement).innerText ?? ""),
      )
    )
      return true;
    // A plain <aside>/<div> banner: compact, mentions privacy, and offers
    // both an accept-type control and a reject- or settings-type one (or,
    // when pay or accept, a subscription).
    let node = element.parentElement;
    for (let depth = 0; node && depth < 6; depth++, node = node.parentElement) {
      if (!/^(?:ASIDE|SECTION|FOOTER|FORM|DIV)$/.test(node.tagName)) continue;
      if (node.querySelector("main, article, nav, header")) return false;
      if (!privacyText.test(node.innerText ?? "")) continue;
      const labels = Array.from(
        node.querySelectorAll('button, [role="button"], a[href]'),
      ).map(label);
      if (
        labels.some((text) => acceptType.test(text)) &&
        labels.some((text) => pairedWith.test(text))
      )
        return true;
    }
    return false;
  };
  const matches = buttons.filter((element) => {
    const text = label(element);
    return (
      element.matches(input.known) ||
      name.test(text) ||
      (short.test(text) && inConsentPanel(element))
    );
  });
  if (input.mode === "subscription") {
    const offers = buttons.concat(
      Array.from(document.querySelectorAll("a[href]")).filter(visible),
    );
    return offers.filter(
      (element) =>
        subscription.test(label(element)) &&
        (inConsentPanel(element, subscription) ||
          // A consent platform's own frame, as with Sourcepoint.
          (window !== window.top &&
            privacyText.test(document.body?.innerText ?? ""))),
    ).length;
  }
  if (input.mode === "count") return matches.length;
  if (matches.length !== 1) return 0;
  (matches[0] as HTMLElement).click();
  return 1;
}
