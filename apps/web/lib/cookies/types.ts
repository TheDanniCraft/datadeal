export type CookiePurpose =
  "advertising" | "analytics" | "consent" | "security" | "needed";

/** A cookie of the database, explained by a source we read. */
export type CookieEntry = {
  /** Its address under /cookies. */
  slug: string;
  /** As shown; a changing part is a star, as in "_ga_*". */
  name: string;
  /** Matches the name in a browser's list; missing when it never changes. */
  match?: RegExp;
  /**
   * The other sites it is stored under. Set for names several companies use
   * and for cookies that never belong to the visited site.
   */
  sites?: readonly string[];
  /** The product it comes from. */
  owner: string;
  /** The company behind the product. */
  company: string;
  purpose: CookiePurpose;
  /** What it does, in one short sentence. */
  summary: string;
  details: readonly string[];
  /** How long it stays according to its maker. */
  stays?: string;
  source: { label: string; url: string };
};
