import type { Metadata } from "next";
import type { MDXContent } from "mdx/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appOrigin, brand, siteConfig } from "@datadeal/config";
import { PageHeader } from "../../page-header";
import {
  articleDate,
  articles,
  findArticle,
  type ArticleSlug,
} from "../../../lib/articles";
import { authorPath, authors } from "../../../lib/authors";
import { pageMetadata } from "../../../lib/page-metadata";
import { textLink } from "../../../lib/link-style";
import { adsenseSlots, sampleDisplayUnit } from "../../../lib/ads/adsense";
import NewsSites from "../../../content/articles/news-sites-before-you-accept.mdx";
import OnlineShops from "../../../content/articles/online-shops-few-cookies.mdx";
import RejectAll from "../../../content/articles/what-reject-all-does.mdx";
import CompaniesThatSeeYouMost from "../../../content/articles/companies-that-see-you-most.mdx";
import PayOrOkay from "../../../content/articles/pay-or-okay.mdx";
import StateDec2026 from "../../../content/articles/state-of-tracking-december-2026.mdx";
import BanksHealth from "../../../content/articles/banks-and-health-insurers.mdx";
import AdIds from "../../../content/articles/advertising-ids-explained.mdx";
import { ArticleAd } from "./article-ad";
import { FigureTable } from "./figure-table";

/** Each article's body, written in content/articles. */
const bodies: Record<ArticleSlug, MDXContent> = {
  "companies-that-see-you-most": CompaniesThatSeeYouMost,
  "pay-or-okay": PayOrOkay,
  "state-of-tracking-december-2026": StateDec2026,
  "banks-and-health-insurers": BanksHealth,
  "advertising-ids-explained": AdIds,
  "what-reject-all-does": RejectAll,
  "online-shops-few-cookies": OnlineShops,
  "news-sites-before-you-accept": NewsSites,
};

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
    image: "/share/articles",
  });
  return {
    ...metadata,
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
  const origin = appOrigin();
  // Tells search engines what the page is, who wrote it and when.
  const structured = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.published,
    author: {
      "@type": "Person",
      name: author.name,
      url: origin + authorPath(article.author),
    },
    publisher: { "@type": "Organization", name: brand.name, url: origin },
    mainEntityOfPage: `${origin}/articles/${article.slug}`,
  };
  return (
    <article className="mx-auto grid max-w-prose gap-8 py-10 md:py-16">
      <script
        type="application/ld+json"
        // A fixed object of our own text, so nothing in it can close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <div className="grid gap-4">
        <Link className={`${textLink} text-sm`} href="/articles">
          All articles
        </Link>
        <PageHeader title={article.title}>{article.description}</PageHeader>
        <p className="text-sm text-muted">
          {article.topic} · By{" "}
          <Link className={textLink} href={authorPath(article.author)}>
            {author.name}
          </Link>{" "}
          ·{" "}
          <time dateTime={article.published}>
            {articleDate(article.published)}
          </time>
        </p>
      </div>
      <div className="leading-relaxed [&_figure]:mt-6 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_li]:mt-2 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-4 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
        <Body components={{ Ad: () => ad, FigureTable }} />
      </div>
    </article>
  );
}
