import type { AuthorSlug } from "./authors";

/**
 * Articles written for DataDeal, newest first. Each one's body is
 * content/articles/<slug>.mdx. Figures in an article are as of its date;
 * the live ones are on /insights.
 */
export const articles = [
  {
    slug: "internet-privacy-2026",
    title: "2026 on the internet: who tracked you, who had to pay",
    searchTitle: "Online tracking statistics 2026: cookies, trackers, fines",
    description:
      "The year in numbers and seven moments: how many websites track you, which companies are everywhere, who was fined, and what happens to cookie banners in 2027.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Study",
    minutes: 5,
  },
  {
    slug: "what-is-legitimate-interest",
    title: "You said no to everything. Did you check the second tab?",
    searchTitle: "What is “legitimate interest” in a cookie banner?",
    description:
      "Many cookie banners have a second list that is switched on from the start. What legitimate interest means, when it is fine, and how to object.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "what-is-criteo",
    title: "Why the shoes you didn’t buy keep following you",
    searchTitle: "What is Criteo, and how do you turn it off?",
    description:
      "Criteo is the company behind many ads for things you have already looked at. How it works, where we found it, and how to get rid of it.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "websites-that-do-not-track-you",
    title: "These websites leave you alone",
    searchTitle: "Websites that don’t track you: our best-rated sites",
    description:
      "Very few websites got our best grade. Who they are, what a page without trackers looks like, and why we didn’t make the list ourselves.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Study",
    minutes: 4,
  },
  {
    slug: "which-websites-track-the-most",
    title: "Shops, news, banks: who tracks you the most?",
    searchTitle: "Which websites track you the most? 228 compared",
    description:
      "We sorted 228 websites by what they do. News sites do worst, shops want to recognise you, and social networks only look harmless.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Study",
    minutes: 4,
  },
  {
    slug: "what-is-google-tag-manager",
    title: "One line of code, and half the web is in it",
    searchTitle: "What is Google Tag Manager (googletagmanager.com)?",
    description:
      "googletagmanager.com is on more than half of the websites we checked. What it does, whether it tracks you, and what a German court said about it.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "who-pays-for-the-internet",
    title: "Who pays for the internet?",
    searchTitle: "Who pays for the internet? Ads, affiliate links and data",
    description:
      "Even cat pictures have to be stored somewhere. Who pays the bill: ads, affiliate links, data, readers or donors, and whether ads really need tracking.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 6,
  },
  {
    slug: "what-your-links-give-away",
    title: "The link you shared has your name on it",
    searchTitle: "Tracking links: what igsh, si, fbclid and utm give away",
    description:
      "Links from Instagram, TikTok and YouTube can show strangers who shared them. How to clean a link, which extensions help, and why affiliate codes can stay.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 7,
  },
  {
    slug: "good-cookie-bad-cookie",
    title: "The Good, the Bad and the Cookie",
    searchTitle: "Good and bad cookies: how to tell them apart",
    description:
      "We sorted 4,263 cookies from 130 websites. A quarter work for you, almost half are there for ads, and the rest wear two hats. Four questions to tell them apart.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "manifest-v3-and-ad-blockers",
    title: "Does Google want to kill ad blockers?",
    searchTitle: "Manifest V3: does Google want to kill ad blockers?",
    description:
      "Manifest V3 pushed the full uBlock Origin out of Chrome. Security or business? The evidence for both sides, what the blocker makers say, and what nobody can know.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 6,
  },
  {
    slug: "privacy-extensions",
    title: "How to block ads and trackers, on every device",
    searchTitle: "Block ads and trackers: uBlock Origin, AdGuard, NextDNS",
    description:
      "Which blocker fits your browser, who writes the filter lists, how AdGuard DNS and NextDNS cover your apps too, and why a wrong extension is worse than none.",
    published: "2027-01-01",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 8,
  },
  {
    slug: "cookie-names-explained",
    title: "_ga, _fbp, __cf_bm: what your cookies are called, and why",
    searchTitle: "Cookie names explained: _ga, _fbp, _gcl_au, __cf_bm",
    description:
      "The names in your cookie list look like nonsense, but they tell you who is watching. A small dictionary, and a cookie that knows when you came.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "german-and-english-websites",
    title: "Are German websites better for your privacy?",
    searchTitle: "German vs. English websites: who tracks you more?",
    description:
      "We compared 73 .de sites with 37 well-known English-language ones. The difference is real, but it only lasts until you click “Accept all”.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "delete-your-advertising-id",
    title: "Your phone has an advertising number. Delete it",
    searchTitle: "Delete your advertising ID: Android, iPhone, Windows",
    description:
      "Apps recognise you by it, and it takes less than a minute to get rid of. The steps for Android, iPhone and Windows, and what changes afterwards.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "what-is-doubleclick",
    title: "What is doubleclick.net doing in your browser?",
    searchTitle: "What is doubleclick.net? Virus, tracker or harmless?",
    description:
      "You never visited it, but it is on almost half the sites we checked. Who is behind the address, whether it is dangerous, and how to block it.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "be-private-online",
    title: "How to be completely private online, in one click",
    searchTitle: "How to be private online: what really helps",
    description:
      "It really works. But you may not like how. A joke, a small game, and the steps that are worth your time, including what a VPN can’t promise.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 5,
  },
  {
    slug: "data-leaks-of-2026",
    title: "Your data was leaked again. How they got in this time",
    searchTitle: "Data leaks of 2026: how the attackers got in",
    description:
      "IKEA, Yazio, even 1Password: a look at the leaks of 2026, the side doors the attackers used, and what you can do before the next one.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "is-self-hosting-always-better",
    title: "Is hosting it yourself always better?",
    searchTitle: "Is self-hosting safer? Privacy against security",
    description:
      "No big company sees your data any more. But who installs the updates? Run your own server for a year and see how it goes.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "email-aliases-explained",
    title: "Give every website its own email address",
    searchTitle: "Email aliases explained: one address per website",
    description:
      "One leaks it, all the spam comes to you. How aliases put an end to that, which services are free, and how your password manager helps.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "data-removal-services",
    title: "They promise to delete your data. Look who’s behind them",
    searchTitle: "Data removal services like Incogni: worth it?",
    description:
      "Incogni and others write to data brokers for you. How well that works, what it costs you, and why some of them are related to companies that collect data.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 6,
  },
  {
    slug: "ask-a-company-for-your-data",
    title: "How to find out what a company knows about you",
    searchTitle: "GDPR data request: put your letter together",
    description:
      "You are allowed to ask, and they have to answer. Put your letter together in a minute, in English or German, and see what happens next.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "sign-in-with-google",
    title: "What happens when you sign in with Google",
    searchTitle: "Is “Sign in with Google” safe? What it shares",
    description:
      "One click instead of another password. Compare what the website and Google learn, how Apple does it, and when your own password is better.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "deleting-cookies-is-not-enough",
    title: "You deleted your cookies. The shop still knows you",
    searchTitle: "Why deleting cookies is not enough",
    description:
      "Websites can write things down in more places than cookies. Try to shake off a shop, and learn which button really clears everything.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "the-auction-behind-every-ad",
    title: "The auction behind every ad",
    searchTitle: "Real-time bidding explained: the auction behind ads",
    description:
      "While a page loads, companies bid for you. Run such an auction in slow motion and see what the bidders learn about you.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "private-window-and-vpn",
    title: "What a private window and a VPN really hide",
    searchTitle: "Incognito mode and VPN: what they really hide",
    description:
      "One tidies up on your computer, the other moves the trust. Flip the switches and see who can still watch you.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 5,
  },
  {
    slug: "read-a-privacy-policy",
    title: "How to read a privacy policy in three minutes",
    description:
      "Nobody reads them, and you don’t have to. Five words to search for, and the sentences that should make you suspicious.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "fake-captchas-that-install-malware",
    title: "The captcha that installs malware",
    searchTitle: "Fake captcha scam: the captcha that installs malware",
    description:
      "Fake Cloudflare checks get people to infect their own computers. Try a harmless copy, learn to spot the real ones, and see what to do if it happened to you.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "tracking-pixels-in-emails",
    title: "How a mail tells its sender that you opened it",
    searchTitle: "Email tracking pixels: how senders see you opened it",
    description:
      "An invisible picture is enough. Open a mail and see what the sender finds out, and what Gmail, Apple Mail and you can do about it.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Explainer",
    minutes: 4,
  },
  {
    slug: "companies-that-see-you-most",
    title: "The companies that see you on the most websites",
    description:
      "Google did advertising or analytics on 77 of 129 sites we scanned, Microsoft on 40, Meta on 35. Who else is there, and what “Reject all” changes.",
    published: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
    minutes: 7,
  },
  {
    slug: "why-captchas-get-weirder",
    title: "Why captchas are turning into a fever dream",
    searchTitle: "Why captchas are getting harder and weirder",
    description:
      "Captchas used to be five crooked letters. Now they ask for things that don’t exist. Race a bot over three levels and see why.",
    published: "2026-12-30",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 6,
  },
  {
    slug: "captchas-to-try",
    title: "Every type of captcha, and how bots solve them",
    searchTitle: "Types of captcha: try them all, and how bots solve them",
    description:
      "Letters, bicycles, dice, puzzle pieces and tests you never see. Solve them all yourself, and watch how a bot does it.",
    published: "2026-12-29",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 11,
  },
  {
    slug: "when-tracking-protects-you",
    title: "Why websites want to know if you’re a robot",
    description:
      "Captchas and bot checks examine your browser, much like trackers do. Why you often benefit from that, where it goes wrong and what a fair check looks like.",
    published: "2026-12-28",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Opinion",
    minutes: 7,
  },
  {
    slug: "cookie-banner-tricks",
    title: "How cookie banners nudge you",
    searchTitle: "Cookie banner dark patterns: how they nudge you",
    description:
      "Build the worst cookie banner you can and see why small tricks work so well, which ones are allowed and how to spot them.",
    published: "2026-12-27",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 5,
  },
  {
    slug: "why-websites-want-cookies",
    title: "Why websites want you to accept cookies",
    description:
      "It isn’t always about selling your data. What site owners hope to learn, why a “no” costs small projects more, and how to help the ones you like anyway.",
    published: "2026-12-26",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Opinion",
    minutes: 7,
  },
  {
    slug: "how-long-cookies-last",
    title: "How long cookies stay in your browser",
    description:
      "We sorted 4,067 cookies by lifetime. The ones a site needs are mostly gone within a day; 30% of advertising cookies are set for more than a year.",
    published: "2026-12-25",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
    minutes: 6,
  },
  {
    slug: "check-a-website-yourself",
    title: "How to check a website’s tracking yourself",
    description:
      "Five minutes, no extra software: see which cookies a site sets before you choose, who else is listening, and what “Reject all” really changes.",
    published: "2026-12-24",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 5,
  },
  {
    slug: "cookie-banner-check",
    title: "How fair are cookie banners? We checked 94",
    description:
      "45 of 94 banners let you reject with one click, 17 only offer a subscription instead. Size, colours, hidden switches and 16 banners that pass.",
    published: "2026-12-23",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
    minutes: 5,
  },
  {
    slug: "browser-fingerprinting",
    title: "Browser fingerprinting: the tracking you can’t delete",
    description:
      "39 of 166 sites we checked read our browser in a way typical of fingerprinting, 32 of them before we chose. Who does it, why, and what “Reject all” changes.",
    published: "2026-12-22",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
    minutes: 8,
  },
  {
    slug: "where-websites-are-hosted",
    title: "Where the websites you visit really come from",
    description:
      "139 of 174 sites we scanned are delivered by an American company. How many German ones are among them, what such a provider can see, and when it matters.",
    published: "2026-12-21",
    updated: "2026-12-31",
    author: "thedannicraft",
    topic: "Study",
    minutes: 5,
  },
  {
    slug: "pay-or-okay",
    title: "Pay or okay: what you get for clicking okay",
    description:
      "On sites that offer only “okay” or a subscription, a typical visit after okay ended with 44 cookies and 32 outside companies, against 22 and 6 where you can reject.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
    minutes: 6,
  },
  {
    slug: "state-of-tracking-december-2026",
    title: "State of tracking, December 2026",
    description:
      "Our first monthly overview: how 129 websites score, how many track before you choose, which companies show up most, and how the categories compare.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Report",
    minutes: 7,
  },
  {
    slug: "banks-and-health-insurers",
    title: "What banks and health insurers do in your browser",
    description:
      "Who finds out when you open your bank’s website? Two of three health insurers contacted no outside server, and health services split in two.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
    minutes: 7,
  },
  {
    slug: "advertising-ids-explained",
    title: "What an advertising ID is, and who gets yours",
    description:
      "A plain guide to advertising IDs like _fbp or _gcl_au: how they recognise your browser across sites, and which companies got one on the 128 sites we scanned.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Guide",
    minutes: 8,
  },
  {
    slug: "what-reject-all-does",
    title: "What “Reject all” really does",
    searchTitle: "What does “Reject all” mean, and what does it do?",
    description:
      "We compared what 43 sites do after “Reject all” and after “Accept all”. Rejecting keeps more than half of the cookies away, but not the early tracking.",
    published: "2026-12-20",
    author: "thedannicraft",
    topic: "Study",
    minutes: 6,
  },
  {
    slug: "online-shops-few-cookies",
    title: "Online shops: fewer cookies, earlier tracking",
    description:
      "We scanned 21 online shops. They leave fewer cookies than most sites, yet every shop we could rate started tracking before we answered the cookie banner.",
    published: "2026-12-19",
    author: "thedannicraft",
    topic: "Study",
    minutes: 5,
  },
  {
    slug: "news-sites-before-you-accept",
    title: "What news sites do before you click “Accept”",
    description:
      "We scanned 22 news and magazine sites. Most start tracking before you answer the cookie banner, and after “Accept all” a typical one leaves 45 cookies.",
    published: "2026-12-19",
    author: "thedannicraft",
    topic: "Study",
    minutes: 4,
  },
] as const satisfies readonly {
  slug: string;
  title: string;
  /** For search results, with the words people search for; else the title. */
  searchTitle?: string;
  description: string;
  published: string;
  /** When the text or its figures last changed, if later. */
  updated?: string;
  author: AuthorSlug;
  topic: string;
  /** Reading time, checked against the text by a test. */
  minutes: number;
}[];

export type Article = (typeof articles)[number];
export type ArticleSlug = Article["slug"];

/** The day an article last changed. */
export const articleChanged = (article: Article) =>
  "updated" in article ? article.updated : article.published;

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
