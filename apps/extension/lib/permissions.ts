import type { Browser } from "wxt/browser";

/** Every http and https site. Optional in the manifest, asked for at runtime. */
export const allSites = { origins: ["https://*/*", "http://*/*"] };

/**
 * What a browser scan and work mode need: network requests and cookies in
 * the scan window, on any site it measures.
 */
export const scanPermissions = {
  permissions: [
    "webRequest",
    "cookies",
  ] as Browser.permissions.Permissions["permissions"],
  origins: allSites.origins,
};
