import { siteConfig } from "@datadeal/config";

// Public seller identifier supplied by the DataDeal publisher in AdSense.
export const adsensePublisher = "pub-6207651722352023";
export const adsenseClient = `ca-${adsensePublisher}`;
/** Loads AdSense ads and Google's certified consent message (IAB TCF). */
export const adsenseScriptUrl = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`;

/** Off in development so local work stays free of Google requests. */
export function adsenseEnabled() {
  return siteConfig().adsense.enabled;
}

/** Whether reports carry AdSense too, not only the other pages. */
export function adsenseOnReports() {
  return adsenseEnabled() && siteConfig().adsense.reports;
}

function slot(value: string | null) {
  const id = value?.trim();
  return id && /^[0-9]{5,20}$/.test(id) ? id : undefined;
}

export type AdSenseSlots = { banner?: string; rail?: string };

/** Ad unit ids from the site config. A placement without one renders nothing. */
export function adsenseSlots(): AdSenseSlots | undefined {
  if (!adsenseEnabled()) return;
  const configured = siteConfig().adsense.slots;
  const slots = {
    banner: slot(configured.banner),
    rail: slot(configured.rail),
  };
  return slots.banner || slots.rail ? slots : undefined;
}

/** Google's sample rewarded ad unit, only used in local development. */
export const sampleRewardedUnit = "/22639388115/rewarded_web_example";

/** Google's sample GPT display unit, only used in local development. */
export const sampleDisplayUnit = "/6355419/Travel/Europe/France/Paris";
