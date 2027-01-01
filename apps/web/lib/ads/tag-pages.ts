export const adsenseScriptId = "datadeal-adsense";

/** Reports are generated pages; they only get the AdSense tag when the config says so. */
export function loadsAdsenseTag(path: string, reports: boolean) {
  return reports || !path.startsWith("/report/");
}
