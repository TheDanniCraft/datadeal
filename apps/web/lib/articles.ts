import type { AuthorSlug } from "./authors";

/**
 * Articles written for DataDeal, newest first. Each one's body is
 * content/articles/<slug>.mdx. Figures in an article are as of its date;
 * the live ones are on /insights.
 */
export const articles = [
  {
    slug: "companies-that-see-you-most",
    title: "The companies that see you on the most websites",
    description:
      "Google did advertising or analytics on 77 of 129 sites we scanned, Microsoft on 40, Meta on 35. Who else is there, and what “Reject all” changes.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
  },
  {
    slug: "pay-or-okay",
    title: "Pay or okay: what you get for clicking okay",
    description:
      "On sites that offer only “okay” or a subscription, a typical visit after okay ended with 44 cookies and 32 outside companies, against 22 and 6 where you can reject.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
  },
  {
    slug: "state-of-tracking-december-2026",
    title: "State of tracking, December 2026",
    description:
      "Our first monthly overview: how 129 websites score, how many track before you choose, which companies show up most, and how the categories compare.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Report",
  },
  {
    slug: "banks-and-health-insurers",
    title: "What banks and health insurers do in your browser",
    description:
      "Every bank we could rate sent data to Google and Meta. Two of three health insurers contacted no outside server, and health services split in two.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
  },
  {
    slug: "advertising-ids-explained",
    title: "What an advertising ID is, and who gets yours",
    description:
      "A plain guide to advertising IDs like _fbp or _gcl_au: how they recognise your browser across sites, and which companies got one on the 128 sites we scanned.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Guide",
  },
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
