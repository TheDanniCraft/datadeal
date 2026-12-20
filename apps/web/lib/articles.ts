import type { AuthorSlug } from "./authors";

/**
 * Articles written for DataDeal, newest first. Each one's body is
 * content/articles/<slug>.mdx. Figures in an article are as of its date;
 * the live ones are on /insights.
 */
export const articles = [
  {
    slug: "what-reject-all-does",
    title: "What “Reject all” really does",
    description:
      "We compared what 43 sites do after “Reject all” and after “Accept all”. Rejecting keeps more than half of the cookies away, but it doesn’t undo tracking that started before you clicked.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
  },
  {
    slug: "online-shops-few-cookies",
    title: "Online shops: fewer cookies, earlier tracking",
    description:
      "We scanned 21 online shops. They leave fewer cookies than most sites, yet every shop we could rate started tracking before we answered the cookie banner.",
    published: "2026-12-19",
    author: "thedannicraft",
    topic: "Study",
  },
  {
    slug: "news-sites-before-you-accept",
    title: "What news sites do before you click “Accept”",
    description:
      "We scanned 22 news and magazine sites. Most start tracking before you answer the cookie banner, and after “Accept all” a typical one leaves 45 cookies.",
    published: "2026-12-19",
    author: "thedannicraft",
    topic: "Study",
  },
] as const satisfies readonly {
  slug: string;
  title: string;
  description: string;
  published: string;
  author: AuthorSlug;
  topic: string;
}[];

export type Article = (typeof articles)[number];
export type ArticleSlug = Article["slug"];

export const findArticle = (slug: string) =>
  articles.find((article) => article.slug === slug);

/** "19 December 2026", the way the site writes dates. */
export const articleDate = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
