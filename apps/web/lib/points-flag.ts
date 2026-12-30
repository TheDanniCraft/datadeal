// Switches free of server imports so account UI shared with client components
// can read them.
import { siteConfig } from "@datadeal/config";
import { sampleRewardedUnit } from "./ads/adsense";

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

/** Points earned from Google's sample ad unit (local development only). */
export function localPointsEnabled() {
  return localRewardEnabled() && siteConfig().points.localSampleAds;
}

/**
 * A live rewarded ad unit is set up. Its callback is checked, and rewards
 * earned earlier stay usable even while no new ads are offered.
 */
export function liveRewardsConfigured() {
  const { enabled, rewardedAds } = siteConfig().points;
  return (
    enabled &&
    /^\/\d+(,\d+)?(\/[\w.*\\!<:()-]+)+$/.test(rewardedAds.unit ?? "") &&
    (process.env.BETTER_AUTH_SECRET?.length ?? 0) >= 32
  );
}

/** Live rewarded ads are offered and Google's callback grants their rewards. */
export function liveRewardsEnabled() {
  const { enabled, callbackAdUnit } = siteConfig().points.rewardedAds;
  return enabled && Boolean(callbackAdUnit) && liveRewardsConfigured();
}

/** Rewards from ads can exist here, so their cookies and flights are read. */
export function adRewardsReadable() {
  return localRewardEnabled() || liveRewardsConfigured();
}

/** The rewarded ad unit to offer for points and unlocks, if any. */
export function rewardedAdUnit() {
  if (localPointsEnabled()) return sampleRewardedUnit;
  return liveRewardsEnabled() ? siteConfig().points.rewardedAds.unit : null;
}

/**
 * Points as a currency: balance, packs, unlocks, boosts, watches and API
 * prices. On locally with sample ads, or wherever the site config turns it on.
 */
export function pointsEnabled() {
  return localPointsEnabled() || siteConfig().points.enabled;
}
