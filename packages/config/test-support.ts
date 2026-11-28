import { siteProfiles, type SiteConfig, type SiteProfile } from "./site";

const committed = structuredClone(siteProfiles);

/** Tests only: change one profile's settings until `resetSiteConfig`. */
export function changeSiteConfig(
  profile: SiteProfile,
  change: (config: SiteConfig) => void,
) {
  change(siteProfiles[profile]);
}

/** Tests only: restore the committed settings. */
export function resetSiteConfig() {
  for (const profile of ["production", "development"] as const)
    siteProfiles[profile] = structuredClone(committed[profile]);
}

/**
 * Tests only: use these Creem products in both profiles. `packs` uses the
 * `points:priceCents:productId,...` notation.
 */
export function setCreemProducts({
  monthly = null,
  yearly = null,
  packs = "",
}: {
  monthly?: string | null;
  yearly?: string | null;
  packs?: string;
}) {
  const pointPacks = packs
    ? packs.split(",").map((entry) => {
        const [points, price, product] = entry.split(":");
        return { points: Number(points), price: Number(price), product };
      })
    : [];
  for (const profile of ["production", "development"] as const)
    changeSiteConfig(profile, (config) => {
      config.creem = {
        ...config.creem,
        monthlyProduct: monthly,
        yearlyProduct: yearly,
        pointPacks,
      };
    });
}
