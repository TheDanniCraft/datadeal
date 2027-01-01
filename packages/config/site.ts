/**
 * DataDeal's non-secret settings, committed with the code. The production
 * profile applies when NODE_ENV is "production" (the Docker images and
 * `next build`); everything else (dev server, tests, local worker) uses the
 * development profile. Secrets (database URL, auth/scan secrets, API keys)
 * stay in the environment and are never read here.
 *
 * This module has no Node imports so client components may read it.
 */

export type SiteProfile = "production" | "development";
export type MailTransport = "usesend" | "local";
export type ClaudeEffort = "low" | "medium" | "high";

/** A point pack sold through Creem. `product` is null until it exists. */
export type PointPackSetting = {
  points: number;
  price: number;
  product: string | null;
};

export type SiteConfig = {
  profile: SiteProfile;
  /** Public origin for links, sign-in, checkout returns and origin checks. */
  appOrigin: string;
  /** Header carrying the visitor IP from the edge proxy (Cloudflare). */
  trustedClientIpHeader: string | null;
  points: {
    /** Points as a currency: balance, packs, unlocks, boosts, watches, API. */
    enabled: boolean;
    /** Google's sample rewarded ad unit (local development only). */
    localSampleAds: boolean;
    /**
     * The live rewarded ad unit in Google Ad Manager. With only `unit` set,
     * Google's callback is checked and logged but grants nothing. Set
     * `enabled` after the go-live checks in the README ("Live rewarded ads").
     */
    rewardedAds: {
      enabled: boolean;
      /** Ad unit path, `/<network code>/<unit>`. */
      unit: string | null;
      /** The `ad_unit` value Google sends in the callback for this unit. */
      callbackAdUnit: string | null;
    };
  };
  adsense: {
    /** Loads the AdSense tag and Google's consent message for non-Pro visitors. */
    enabled: boolean;
    /** Also loads them on reports. Off: Google advises against ad code on generated pages. */
    reports: boolean;
    /** Numeric AdSense ad unit ids. A placement without an id renders nothing. */
    slots: { banner: string | null; rail: string | null };
  };
  creem: {
    mode: "test" | "live";
    /** Pro subscriptions. Billing stays unavailable while either is null. */
    monthlyProduct: string | null;
    yearlyProduct: string | null;
    /** One-time EUR point packs, never sharing a Pro product. */
    pointPacks: PointPackSetting[];
  };
  pricing: { monthlyCents: number; yearlyCents: number; currency: "EUR" };
  /** Developer API requests paid in points. */
  developerApiPreview: boolean;
  /** Browser extension store page linked from reports of blocking sites. */
  extensionUrl: string | null;
  umami: {
    /** Self-hosted Umami. Its tracker and /api/send are proxied first-party. */
    origin: string;
    websiteId: string;
  } | null;
  mail: {
    /** `usesend` posts to the useSend API; `local` writes a local outbox file. */
    transport: MailTransport;
    from: string;
    usesendEndpoint: string;
    /** Local outbox file, relative to the process working directory. */
    localOutbox: string;
  };
  /**
   * The article newsletter. Readers sign up to a useSend contact book, which
   * must have double opt-in turned on. Cloudflare Turnstile keeps programs
   * from signing up strangers. Null switches the newsletter off.
   */
  newsletter: { contactBookId: string; turnstileSiteKey: string } | null;
  worker: {
    claudeModel: string;
    claudeEffort: ClaudeEffort;
    /** Public content pages per scan, in addition to the homepage (1-12). */
    contentPageLimit: number;
    /** Compare documented identifiers within one signed-out browser visit. */
    compareVisitIdentifiers: boolean;
    /**
     * Rescan the most requested sites every week at DataDeal's own cost.
     * Off while the site earns nothing: every scan costs AI credits. Watches
     * paid with Pro or points run either way.
     */
    freeWeeklyRescans: boolean;
    /** Egress proxy for the scanner's browser (the compose service). */
    browserProxy: string | null;
  };
};

/** Legal provider (§ 5 DDG) and privacy controller. */
export const operator = {
  name: "Daniel Trui",
  street: "Frankenweg 12",
  postalCode: "75438",
  city: "Knittlingen",
  country: "Germany",
  email: "contact@datadeal.app",
  phone: "+49 176 66330972",
  vatId: "DE420613306",
  /** Responsible for content under § 18 Abs. 2 MStV. */
  contentResponsible: "Daniel Trui",
} as const;

const shared = {
  pricing: { monthlyCents: 399, yearlyCents: 3499, currency: "EUR" },
  extensionUrl: null,
  mail: {
    from: "DataDeal <noreply@datadeal.app>",
    usesendEndpoint: "https://newsletter.cloud.thedannicraft.de/api/v1/emails",
    localOutbox: ".env.local-mail",
  },
  worker: {
    claudeModel: "claude-opus-5-5",
    claudeEffort: "medium",
    contentPageLimit: 3,
    compareVisitIdentifiers: false,
    freeWeeklyRescans: false,
  },
} as const;

const umamiOrigin = "https://umami.cloud.thedannicraft.de";

export const siteProfiles: Record<SiteProfile, SiteConfig> = {
  production: {
    profile: "production",
    appOrigin: "https://datadeal.app",
    trustedClientIpHeader: "CF-Connecting-IP",
    points: {
      enabled: true,
      localSampleAds: false,
      rewardedAds: {
        enabled: false,
        unit: "/23419919389/datadeal_rewarded",
        callbackAdUnit: "/23419919389/datadeal_rewarded",
      },
    },
    // Fill in the AdSense ad unit ids (Ads > By ad unit > Display ads).
    adsense: {
      enabled: true,
      reports: false,
      slots: { banner: null, rail: null },
    },
    creem: {
      mode: "live",
      monthlyProduct: "prod_6y6jXU9YZEv8QUJDxoayZe",
      yearlyProduct: "prod_51zUq4Yv4Hlai7HxiCavZy",
      pointPacks: [
        { points: 10000, price: 500, product: "prod_26FIn1VmyLuxVqbo9tQIA6" },
        { points: 25000, price: 1100, product: "prod_2aCinJuBgpkjmkKZLQCbvM" },
        { points: 50000, price: 2000, product: "prod_1M8bhXcIIlVg2RTCPBKqmx" },
      ],
    },
    pricing: shared.pricing,
    developerApiPreview: false,
    extensionUrl: shared.extensionUrl,
    umami: {
      origin: umamiOrigin,
      websiteId: "eeb2ddca-3ee8-4c41-aac9-db53f26b57da",
    },
    mail: { ...shared.mail, transport: "usesend" },
    // Stays off until TURNSTILE_SECRET_KEY is set as well.
    newsletter: {
      contactBookId: "cmybprviv01tlp63covzmn70t",
      turnstileSiteKey: "0x4AAAAAAHLRxo991SPU6TH1",
    },
    worker: { ...shared.worker, browserProxy: "http://browser-egress:8080" },
  },
  development: {
    profile: "development",
    appOrigin: "http://localhost:3000",
    trustedClientIpHeader: null,
    points: {
      enabled: true,
      localSampleAds: true,
      rewardedAds: { enabled: false, unit: null, callbackAdUnit: null },
    },
    adsense: {
      enabled: false,
      reports: false,
      slots: { banner: null, rail: null },
    },
    creem: {
      mode: "test",
      monthlyProduct: "prod_5FSIhGqTUVTj17MTTKx2eq",
      yearlyProduct: "prod_hr6ydJrPu7KB0UUKCgnGI",
      pointPacks: [
        { points: 10000, price: 500, product: "prod_FGbgR6BXqVF7V86xLwsdh" },
        { points: 25000, price: 1100, product: "prod_TfSwlFezbcTUfCJT9JzQA" },
        { points: 50000, price: 2000, product: "prod_1jlt2EQlMjQIP0jpO15oA1" },
      ],
    },
    pricing: shared.pricing,
    developerApiPreview: true,
    extensionUrl: shared.extensionUrl,
    umami: {
      origin: umamiOrigin,
      websiteId: "8f552bfd-2bb7-4c53-93a0-ff339c45d74c",
    },
    mail: { ...shared.mail, transport: "local" },
    // The local mail transport only pretends to sign readers up.
    // Cloudflare's published test key always passes.
    newsletter: {
      contactBookId: "local",
      turnstileSiteKey: "1x00000000000000000000AA",
    },
    worker: { ...shared.worker, browserProxy: null },
  },
};

export function siteProfile(): SiteProfile {
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

/** The settings for the current profile, read on every call. */
export function siteConfig(): SiteConfig {
  return siteProfiles[siteProfile()];
}

/**
 * The app origin. Outside production a test harness may run the dev server on
 * another loopback port and pass APP_ORIGIN; production always uses the
 * committed origin.
 */
export function appOrigin(): string {
  const config = siteConfig();
  if (config.profile === "production") return config.appOrigin;
  const override = process.env.APP_ORIGIN?.trim();
  return override &&
    URL.canParse(override) &&
    new URL(override).origin === override
    ? override
    : config.appOrigin;
}

/** First-party paths that proxy the Umami tracker and its collect endpoint. */
export const umamiPaths = {
  script: "/insights/script.js",
  host: "/insights",
  send: "/insights/api/send",
} as const;
