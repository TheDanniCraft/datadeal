import { siteConfig } from "./site";

export * from "./site";

export function getPricing() {
  const {
    monthlyCents: monthly,
    yearlyCents: yearly,
    currency,
  } = siteConfig().pricing;
  return {
    monthly,
    yearly,
    currency,
    yearlyBestValue: yearly < monthly * 12,
  } as const;
}
export const brand = {
  name: "DataDeal",
  tagline: "Know the deal before you sign up.",
} as const;
