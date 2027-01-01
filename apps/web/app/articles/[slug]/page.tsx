import type { Metadata } from "next";
import type { MDXContent } from "mdx/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appOrigin, brand, siteConfig } from "@datadeal/config";
import { buttonVariants } from "@heroui/styles";
import {
  articleChanged,
  articleDate,
  articles,
  findArticle,
  type ArticleSlug,
} from "../../../lib/articles";
import { authorPath, authors } from "../../../lib/authors";
import { pageMetadata, searchTitle } from "../../../lib/page-metadata";
import { textLink } from "../../../lib/link-style";
import { adsenseSlots, sampleDisplayUnit } from "../../../lib/ads/adsense";
import NewsSites from "../../../content/articles/news-sites-before-you-accept.mdx";
import OnlineShops from "../../../content/articles/online-shops-few-cookies.mdx";
import RejectAll from "../../../content/articles/what-reject-all-does.mdx";
import GoodCookie from "../../../content/articles/good-cookie-bad-cookie.mdx";
import ManifestV3 from "../../../content/articles/manifest-v3-and-ad-blockers.mdx";
import LinksGiveAway from "../../../content/articles/what-your-links-give-away.mdx";
import QuietSites from "../../../content/articles/websites-that-do-not-track-you.mdx";
import WhoTracksMost from "../../../content/articles/which-websites-track-the-most.mdx";
import WhatIsTagManager from "../../../content/articles/what-is-google-tag-manager.mdx";
import InternetPrivacy2026 from "../../../content/articles/internet-privacy-2026.mdx";
import WhatIsLegitimateInterest from "../../../content/articles/what-is-legitimate-interest.mdx";
import WhatIsCriteo from "../../../content/articles/what-is-criteo.mdx";
import WhoPays from "../../../content/articles/who-pays-for-the-internet.mdx";
import PrivacyExtensions from "../../../content/articles/privacy-extensions.mdx";
import CookieNames from "../../../content/articles/cookie-names-explained.mdx";
import GermanAndEnglish from "../../../content/articles/german-and-english-websites.mdx";
import DeleteAdId from "../../../content/articles/delete-your-advertising-id.mdx";
import WhatIsDoubleClick from "../../../content/articles/what-is-doubleclick.mdx";
import BePrivate from "../../../content/articles/be-private-online.mdx";
import DataLeaks from "../../../content/articles/data-leaks-of-2026.mdx";
import SelfHosting from "../../../content/articles/is-self-hosting-always-better.mdx";
import EmailAliases from "../../../content/articles/email-aliases-explained.mdx";
import DataRemoval from "../../../content/articles/data-removal-services.mdx";
import AskForData from "../../../content/articles/ask-a-company-for-your-data.mdx";
import SignInWithGoogle from "../../../content/articles/sign-in-with-google.mdx";
import DeletingCookies from "../../../content/articles/deleting-cookies-is-not-enough.mdx";
import AuctionBehindAds from "../../../content/articles/the-auction-behind-every-ad.mdx";
import PrivateWindow from "../../../content/articles/private-window-and-vpn.mdx";
import ReadPolicy from "../../../content/articles/read-a-privacy-policy.mdx";
import FakeCaptchas from "../../../content/articles/fake-captchas-that-install-malware.mdx";
import TrackingPixels from "../../../content/articles/tracking-pixels-in-emails.mdx";
import CaptchasGetWeirder from "../../../content/articles/why-captchas-get-weirder.mdx";
import CaptchasToTry from "../../../content/articles/captchas-to-try.mdx";
import CookieBannerTricks from "../../../content/articles/cookie-banner-tricks.mdx";
import WhenTrackingProtects from "../../../content/articles/when-tracking-protects-you.mdx";
import WhyWebsitesWantCookies from "../../../content/articles/why-websites-want-cookies.mdx";
import CheckWebsiteYourself from "../../../content/articles/check-a-website-yourself.mdx";
import HowLongCookiesLast from "../../../content/articles/how-long-cookies-last.mdx";
import CookieBannerCheck from "../../../content/articles/cookie-banner-check.mdx";
import WhereWebsitesAreHosted from "../../../content/articles/where-websites-are-hosted.mdx";
import BrowserFingerprinting from "../../../content/articles/browser-fingerprinting.mdx";
import CompaniesThatSeeYouMost from "../../../content/articles/companies-that-see-you-most.mdx";
import PayOrOkay from "../../../content/articles/pay-or-okay.mdx";
import StateDec2026 from "../../../content/articles/state-of-tracking-december-2026.mdx";
import BanksHealth from "../../../content/articles/banks-and-health-insurers.mdx";
import AdIds from "../../../content/articles/advertising-ids-explained.mdx";
import { ArticleArt } from "../article-art";
import { ArticleList } from "../article-list";
import { ArticleAd } from "./article-ad";
import { Advice, Highlight, Method, ShortVersion } from "./article-boxes";
import { BannerTierList, BannerWorkshop } from "./banner-demos";
import { CaptchaRace } from "./captcha-race";
import {
  DiceCaptcha,
  HoldCaptcha,
  LetterCaptcha,
  OrderCaptcha,
  PictureCaptcha,
  PointerPath,
  SliderCaptcha,
  SoundCaptcha,
  SumCaptcha,
  TrapCaptcha,
  TrustScore,
  TurnCaptcha,
} from "./captchas";
import { NewsletterForm } from "../newsletter-form";
import { newsletterSiteKey } from "../../../lib/newsletter";
import { AdIdSwitch } from "./ad-id-switch";
import { AddressQuiz } from "./address-quiz";
import { AliasGame } from "./alias-game";
import { GetPrivate } from "./get-private";
import { HowTheyGotIn } from "./how-they-got-in";
import { ServerYear } from "./server-year";
import { TrackerGame } from "./tracker-game";
import { AdAuction } from "./ad-auction";
import { WhoDeletes } from "./who-deletes";
import { HidingPlaces } from "./hiding-places";
import { LetterBuilder } from "./letter-builder";
import { SignInChoice } from "./sign-in-choice";
import { PolicyHunt } from "./policy-hunt";
import { WhoSeesIt } from "./who-sees-it";
import { ArmsRace } from "./arms-race";
import { ArrowCaptcha } from "./arrow-captcha";
import { HashCompare } from "./hash-compare";
import { WorkCaptcha } from "./work-captcha";
import { CookieQuiz } from "./cookie-quiz";
import { AdNumber, PressTheButton, YourDay } from "./data-demos";
import { Guess } from "./guess";
import { BlockerFinder } from "./blocker-finder";
import { WantedPosters } from "./wanted-posters";
import { LinkCleaner } from "./link-cleaner";
import { StructuredData, breadcrumbs, publisher } from "../../structured-data";
import { TagSuitcase } from "./tag-suitcase";
import { TrackingDuel } from "./tracking-duel";
import { ShoeHunt } from "./shoe-hunt";
import { SecondTab } from "./second-tab";
import { YearQuiz } from "./year-quiz";
import { CatBill } from "./cat-bill";
import { Jury } from "./jury";
import { FilterLab } from "./filter-lab";
import { OutsideAddresses } from "./outside-addresses";
import { CookieDecoder } from "./cookie-decoder";
import { BeforeYouAnswer } from "./before-you-answer";
import { BannerGame } from "./banner-game";
import { BrowserAnswers } from "./browser-answers";
import { FakeCaptcha } from "./fake-captcha";
import { MailPixel } from "./mail-pixel";
import { CookieClock } from "./cookie-clock";
import { RobotCheck } from "./robot-check";
import { SmallSite } from "./small-site";
import { ArticleHeart } from "./article-heart";
import { ArticleContents } from "./article-contents";
import { FigureTable } from "./figure-table";

/** The interactive parts articles can use. */
const demos = {
  ShoeHunt,
  SecondTab,
  YearQuiz,
  TagSuitcase,
  TrackingDuel,
  AdAuction,
  AddressQuiz,
  AdIdSwitch,
  AdNumber,
  AliasGame,
  BannerGame,
  BeforeYouAnswer,
  BlockerFinder,
  WantedPosters,
  LinkCleaner,
  CatBill,
  Jury,
  FilterLab,
  OutsideAddresses,
  CookieDecoder,
  BannerTierList,
  BannerWorkshop,
  BrowserAnswers,
  CaptchaRace,
  CookieClock,
  CookieQuiz,
  DiceCaptcha,
  FakeCaptcha,
  GetPrivate,
  Guess,
  HidingPlaces,
  HoldCaptcha,
  HowTheyGotIn,
  LetterBuilder,
  LetterCaptcha,
  MailPixel,
  OrderCaptcha,
  PictureCaptcha,
  PointerPath,
  PolicyHunt,
  PressTheButton,
  RobotCheck,
  ServerYear,
  SignInChoice,
  SliderCaptcha,
  SmallSite,
  SoundCaptcha,
  SumCaptcha,
  TrackerGame,
  TrapCaptcha,
  TrustScore,
  TurnCaptcha,
  WhoDeletes,
  WhoSeesIt,
  WorkCaptcha,
  ArrowCaptcha,
  ArmsRace,
  HashCompare,
  YourDay,
};

/** Each article's body, written in content/articles. */
const bodies: Record<ArticleSlug, MDXContent> = {
  "good-cookie-bad-cookie": GoodCookie,
  "manifest-v3-and-ad-blockers": ManifestV3,
  "what-your-links-give-away": LinksGiveAway,
  "who-pays-for-the-internet": WhoPays,
  "privacy-extensions": PrivacyExtensions,
  "cookie-names-explained": CookieNames,
  "german-and-english-websites": GermanAndEnglish,
  "delete-your-advertising-id": DeleteAdId,
  "websites-that-do-not-track-you": QuietSites,
  "which-websites-track-the-most": WhoTracksMost,
  "what-is-google-tag-manager": WhatIsTagManager,
  "internet-privacy-2026": InternetPrivacy2026,
  "what-is-legitimate-interest": WhatIsLegitimateInterest,
  "what-is-criteo": WhatIsCriteo,
  "what-is-doubleclick": WhatIsDoubleClick,
  "be-private-online": BePrivate,
  "data-leaks-of-2026": DataLeaks,
  "is-self-hosting-always-better": SelfHosting,
  "email-aliases-explained": EmailAliases,
  "data-removal-services": DataRemoval,
  "ask-a-company-for-your-data": AskForData,
  "sign-in-with-google": SignInWithGoogle,
  "deleting-cookies-is-not-enough": DeletingCookies,
  "the-auction-behind-every-ad": AuctionBehindAds,
  "private-window-and-vpn": PrivateWindow,
  "read-a-privacy-policy": ReadPolicy,
  "fake-captchas-that-install-malware": FakeCaptchas,
  "tracking-pixels-in-emails": TrackingPixels,
  "why-captchas-get-weirder": CaptchasGetWeirder,
  "captchas-to-try": CaptchasToTry,
  "cookie-banner-tricks": CookieBannerTricks,
  "when-tracking-protects-you": WhenTrackingProtects,
  "why-websites-want-cookies": WhyWebsitesWantCookies,
  "check-a-website-yourself": CheckWebsiteYourself,
  "how-long-cookies-last": HowLongCookiesLast,
  "cookie-banner-check": CookieBannerCheck,
  "where-websites-are-hosted": WhereWebsitesAreHosted,
  "browser-fingerprinting": BrowserFingerprinting,
  "companies-that-see-you-most": CompaniesThatSeeYouMost,
  "pay-or-okay": PayOrOkay,
  "state-of-tracking-december-2026": StateDec2026,
  "banks-and-health-insurers": BanksHealth,
  "advertising-ids-explained": AdIds,
  "what-reject-all-does": RejectAll,
  "online-shops-few-cookies": OnlineShops,
  "news-sites-before-you-accept": NewsSites,
};

/** Its own link preview, drawn by app/share/articles/[slug]. */
const articleImage = (slug: string) => `/share/articles/${slug}`;

export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const article = findArticle((await params).slug);
  if (!article) return {};
  const metadata = pageMetadata({
    path: `/articles/${article.slug}`,
    title: article.title,
    description: article.description,
    image: articleImage(article.slug),
  });
  return {
    ...metadata,
    // Link previews keep the headline.
    title: searchTitle(
      "searchTitle" in article ? article.searchTitle : article.title,
    ),
    authors: [
      {
        name: authors[article.author].name,
        url: authorPath(article.author),
      },
    ],
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: article.published,
      modifiedTime: articleChanged(article),
      authors: [authors[article.author].name],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const article = findArticle((await params).slug);
  if (!article) notFound();
  const Body = bodies[article.slug];
  const author = authors[article.author];
  // Google's sample unit in local development; AdSense units otherwise.
  const ad = (
    <ArticleAd
      slot={adsenseSlots()?.banner}
      samplePath={
        process.env.NODE_ENV === "development" &&
        siteConfig().points.localSampleAds
          ? sampleDisplayUnit
          : undefined
      }
    />
  );
  // The two that follow in the list, starting over at its end.
  const position = articles.indexOf(article);
  const next = [1, 2].map(
    (step) => articles[(position + step) % articles.length],
  );
  const origin = appOrigin();
  // Tells search engines what the page is, who wrote it and when.
  const structured = {
    "@type": "Article",
    headline: article.title,
    description: article.description,
    image: origin + articleImage(article.slug),
    datePublished: article.published,
    dateModified: articleChanged(article),
    author: {
      "@type": "Person",
      name: author.name,
      url: origin + authorPath(article.author),
    },
    publisher: publisher(),
    mainEntityOfPage: `${origin}/articles/${article.slug}`,
  };
  const siteKey = newsletterSiteKey();
  return (
    <article className="grid gap-12 py-10 md:gap-16 md:py-16">
      <StructuredData
        data={[
          structured,
          breadcrumbs(
            ["Articles", "/articles"],
            [article.title, `/articles/${article.slug}`],
          ),
        ]}
      />
      <header className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="grid content-center gap-5">
          <p className="text-sm text-muted">
            <Link className={textLink} href="/articles">
              Articles
            </Link>{" "}
            / {article.topic}
          </p>
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance md:text-5xl">
            {article.title}
          </h1>
          <p className="max-w-prose text-lg leading-relaxed text-muted">
            {article.description}
          </p>
          <p className="text-sm text-muted">
            By{" "}
            <Link className={textLink} href={authorPath(article.author)}>
              {author.name}
            </Link>{" "}
            ·{" "}
            <time dateTime={article.published}>
              {articleDate(article.published)}
            </time>{" "}
            {articleChanged(article) !== article.published && (
              <>
                · Updated{" "}
                <time dateTime={articleChanged(article)}>
                  {articleDate(articleChanged(article))}
                </time>{" "}
              </>
            )}
            · {article.minutes} min read
          </p>
        </div>
        <ArticleArt
          slug={article.slug}
          className="aspect-video self-center rounded-3xl"
        />
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-16">
        <div
          id="article"
          className="w-full max-w-prose min-w-0 text-[1.0625rem] leading-relaxed [&_li]:mt-2 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-5 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_li]:marker:text-accent [&>p:first-child]:mt-0 [&>p:first-child]:text-xl [&>p:first-child]:leading-relaxed"
        >
          <Body
            components={{
              Ad: () => <div className="my-10 empty:hidden">{ad}</div>,
              Advice,
              FigureTable,
              Highlight,
              Method,
              ShortVersion,
              ...demos,
            }}
          />
        </div>
        <div className="grid content-start gap-8 self-start lg:sticky lg:top-8">
          <ArticleContents articleId="article" />
          <ArticleHeart slug={article.slug} />
        </div>
      </div>
      {siteKey && <NewsletterForm siteKey={siteKey} />}
      <section
        aria-labelledby="read-next"
        className="grid gap-6 border-t border-border pt-10 md:pt-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="read-next" className="text-2xl font-semibold tracking-tight">
            Read next
          </h2>
          <Link
            href="/reports"
            className={buttonVariants({ variant: "secondary" })}
          >
            Look up a website
          </Link>
        </div>
        <ArticleList articles={next} heading="h3" />
      </section>
    </article>
  );
}
