/** People who write for DataDeal, keyed by the slug of their page. */
export const authors = {
  thedannicraft: {
    name: "TheDanniCraft",
    role: "Founder and developer of DataDeal",
    bio: [
      "TheDanniCraft is an independent developer in Germany who builds and runs DataDeal: the scanner, the scoring rules, the reports and the articles.",
      "The articles here come from the same scans as the reports. Every figure links back to the sites it was measured on, so you can check it yourself.",
    ],
    links: [["GitHub", "https://github.com/TheDanniCraft"]],
  },
} as const;

export type AuthorSlug = keyof typeof authors;

export const authorPath = (slug: AuthorSlug) => `/authors/${slug}`;

export const findAuthor = (slug: string) =>
  Object.hasOwn(authors, slug) ? authors[slug as AuthorSlug] : undefined;
