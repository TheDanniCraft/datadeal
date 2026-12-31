import { cookies } from "./index";
import type { CookieEntry } from "./types";

/** What a part of a name usually means, the most telling parts first. */
const parts: readonly (readonly [match: RegExp, hint: string])[] = [
  [
    /^(__?)?cf(_|uvid|lb|duid)/i,
    "“cf” usually stands for Cloudflare, which protects websites from bots and attacks.",
  ],
  [
    /^_(ga|gat|gid|dc_gtm)/i,
    "“ga” usually stands for Google Analytics, which counts visitors.",
  ],
  [
    /^(_gcl|__g(ads|pi|sas)|_gac)/i,
    "“g” with ads in it usually belongs to Google’s advertising.",
  ],
  [/^_fb/i, "“fb” usually stands for Facebook, so for Meta’s ads."],
  [/^_?tt(_|c|p|wid)/i, "“tt” usually stands for TikTok."],
  [/^_uet/i, "“uet” is the tag of Microsoft Advertising."],
  [
    /^_cl(ck|sk)/i,
    "“cl” usually stands for Microsoft Clarity, which records visits.",
  ],
  [
    /^_hj/i,
    "“hj” stands for Hotjar, which records where people click and scroll.",
  ],
  [
    /^_pk_|^mtm_|matomo/i,
    "It looks like Matomo, a statistics tool websites often run themselves.",
  ],
  [
    /^(AMCV|kndctr|s_|mbox)/,
    "It looks like one of Adobe’s tools for statistics and marketing.",
  ],
  [/^optanon|onetrust/i, "It belongs to OneTrust, a maker of cookie banners."],
  [/^_pin|pinterest/i, "It probably belongs to Pinterest."],
  [/^li_|linkedin/i, "“li” often stands for LinkedIn."],
  [/^_sc(id|tr)/i, "“sc” often stands for Snapchat."],
  [/^_rdt/i, "“rdt” stands for Reddit."],
  [/^_shopify|^cart_/i, "It probably belongs to a shop built with Shopify."],
  [
    /^(wordpress|wp[-_])/i,
    "It belongs to WordPress, the system many websites are built with.",
  ],
  [
    /^(AWS|aws-)/,
    "“AWS” stands for Amazon Web Services, where the website is hosted.",
  ],
  [
    /consent|cookie.?(banner|notice|law|policy|accept)|gdpr|tcf/i,
    "The name suggests that it remembers your answer to the cookie banner.",
  ],
  [
    /csrf|xsrf/i,
    "“csrf” is a protection against other websites sending forms in your name.",
  ],
  [
    /sess(ion)?(_?id)?|sid$/i,
    "“session” or “sid” usually means that it holds your visit together, such as a login.",
  ],
  [
    /auth|token|login|logged/i,
    "It probably has to do with signing in. Don’t show its value to anybody.",
  ],
  [/cart|basket|checkout/i, "It probably remembers your shopping cart."],
  [
    /lang|locale|country|currency|theme/i,
    "It probably remembers a setting, such as your language.",
  ],
  [
    /bot|captcha|challenge|waf/i,
    "It probably belongs to a check against bots.",
  ],
  [
    /^__(Host|Secure)-/,
    "“__Host-” and “__Secure-” mean that the browser only accepted it under strict safety rules.",
  ],
  [
    /(^|[_-])(uu?id|visitor|user_?id|anonymous)/i,
    "“id” or “visitor” usually means that it recognises you.",
  ],
  [
    /^_/,
    "An underscore at the front often means that a script from another company set it.",
  ],
];

const bare = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export type CookieGuess = {
  /** A cookie of the database whose name is nearly the same. */
  similar?: CookieEntry;
  /** What parts of the name suggest, at most two. */
  hints: readonly string[];
};

/** What can still be said about a cookie the database doesn't have. */
export function guessCookie(name: string): CookieGuess {
  const plain = bare(name);
  const similar =
    plain.length > 1
      ? cookies.find((cookie) => bare(cookie.name) === plain)
      : undefined;
  return {
    similar,
    hints: parts
      .filter(([match]) => match.test(name))
      .slice(0, 2)
      .map(([, hint]) => hint),
  };
}
