import { PageHeader } from "../page-header";
import { articles } from "../../lib/articles";
import { textLink } from "../../lib/link-style";
import { pageMetadata } from "../../lib/page-metadata";
import { ArticleList } from "./article-list";
import { NewsletterForm } from "./newsletter-form";
import { newsletterSiteKey } from "../../lib/newsletter";

export const metadata = pageMetadata({
  path: "/articles",
  title: "Articles",
  description:
    "Studies and guides from DataDeal: what websites do with your data, measured across the sites we scan, and how to protect yourself.",
});

/** Every article, newest first. */
export default function ArticlesPage() {
  const siteKey = newsletterSiteKey();
  return (
    <section className="grid gap-10 py-10 md:gap-12 md:py-16">
      <PageHeader title="Articles">
        <p className="max-w-prose text-lg leading-relaxed text-muted">
          What we learn from scanning websites, written up: studies across many
          sites, and guides to protecting your data. Follow along with the{" "}
          <a className={textLink} href="/articles/feed.xml">
            RSS feed
          </a>
          .
        </p>
      </PageHeader>
      <ArticleList articles={articles} featured />
      {siteKey && <NewsletterForm siteKey={siteKey} />}
    </section>
  );
}
