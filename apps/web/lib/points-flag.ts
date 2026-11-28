// Switches free of server imports so account UI shared with client components
// can read them.
import { siteConfig } from "@datadeal/config";

/** Local development with a loopback database and a usable auth secret. */
export function localRewardEnabled() {
  const database = process.env.DATABASE_URL;
  return (
    process.env.NODE_ENV === "development" &&
    (process.env.BETTER_AUTH_SECRET?.length ?? 0) >= 32 &&
    Boolean(
      database &&
      URL.canParse(database) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(new URL(database).hostname),
    )
  );
}

/**
 * Points earned from the local sample ad unit. Only this stays dev-only: there
 * is no approved rewarded ad unit yet, so ad-driven points never reach production.
 */
export function localPointsEnabled() {
  return localRewardEnabled() && siteConfig().points.localSampleAds;
}

/**
 * Points as a currency: balance, packs, unlocks, boosts, watches and API
 * prices. On locally with sample ads, or wherever the site config turns it on.
 */
export function pointsEnabled() {
  return localPointsEnabled() || siteConfig().points.enabled;
}
