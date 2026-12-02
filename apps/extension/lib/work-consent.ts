import { browser } from "wxt/browser";

/**
 * Work mode runs only after the person agreed to what it does, inside the
 * extension (both stores require consent in the product's own interface;
 * a listing or the browser's permission prompt is not enough). Raise the
 * version when the disclosure changes, so everyone agrees to the new text.
 */
export const workConsentVersion = 1;
const consentKey = "datadeal-work-consent";

/** What the person agrees to, shown before work mode can start. */
export const workDisclosure = [
  "Opens websites from DataDeal's queue, not ones you picked, in a separate private window (a throwaway container in Firefox), about one a minute, and closes them again.",
  "Visits them over your internet connection, so DataDeal can measure sites from a real browser, as a visitor sees them.",
  "Clicks the cookie banner's buttons on those sites to measure what each choice changes.",
  "Sends DataDeal the measurement: the companies each site contacted, cookie and storage names (never their values), and the page HTML of the homepage and privacy pages.",
  "Never touches your own tabs, logins or browsing history, and never routes anyone else's traffic: it is not a proxy or bandwidth-sharing service.",
  "Uses some of your data allowance and processor while a site loads.",
  "Earns you DataDeal points, which unlock DataDeal features. They have no cash value.",
  "Stops whenever you turn work mode off in the popup or on the work page.",
] as const;

export async function hasWorkConsent() {
  const { [consentKey]: value } = await browser.storage.local.get(consentKey);
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { version?: unknown }).version === workConsentVersion
  );
}

export async function recordWorkConsent() {
  await browser.storage.local.set({
    [consentKey]: {
      version: workConsentVersion,
      agreedAt: new Date().toISOString(),
    },
  });
}

export async function withdrawWorkConsent() {
  await browser.storage.local.remove(consentKey);
}
