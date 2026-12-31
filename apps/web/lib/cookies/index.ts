import { adsAndAnalytics } from "./ads-and-analytics";
import { toolsAndSecurity } from "./tools-and-security";
import type { CookieEntry, CookiePurpose } from "./types";

export type { CookieEntry, CookiePurpose } from "./types";

/** Every cookie we explain. Add one only with a source that says what it does. */
export const cookies: readonly CookieEntry[] = [
  ...adsAndAnalytics,
  ...toolsAndSecurity,
];

export const purposeLabels: Record<CookiePurpose, string> = {
  advertising: "Advertising",
  analytics: "Statistics",
  consent: "Cookie banner",
  security: "Security",
  needed: "Needed",
};

/** Whether deleting a cookie of this kind is a good idea. */
export const purposeAdvice: Record<CookiePurpose, string> = {
  advertising:
    "Yes, without a second thought. Nothing on the website stops working. It will come back on your next visit, though, unless you reject it in the banner or block it.",
  analytics:
    "You can. The website works just the same, it only counts you as a new visitor next time. To keep it from coming back, reject statistics in the banner.",
  consent:
    "Better not. It knows nothing about you except your answer to the banner. If you delete it, you are asked again on your next visit. That is useful only if you want to change your mind.",
  security:
    "There is little reason to. It protects the website, or you. If you delete it, the check simply runs again, and you may have to solve a captcha.",
  needed:
    "Only if you want to start over. It keeps things running during your visit. Without it, you may be signed out or lose what is in your cart.",
};

export const cookiePath = (slug: string) =>
  "/cookies/" + encodeURIComponent(slug);

const bySlug = new Map(cookies.map((cookie) => [cookie.slug, cookie]));
export const cookieBySlug = (slug: string) => bySlug.get(slug);

/**
 * The entry for a cookie as it is called in a browser. `site` is the other
 * site it is stored under, null for the visited site's own; without it, the
 * name alone decides.
 */
export function findCookie(name: string, site?: string | null) {
  return cookies.find(
    (cookie) =>
      (cookie.match ? cookie.match.test(name) : cookie.name === name) &&
      (site === undefined ||
        !cookie.sites ||
        (site !== null && cookie.sites.includes(site))),
  );
}
