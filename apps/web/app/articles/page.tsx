import { PageHeader } from "../page-header";
import { articles } from "../../lib/articles";
import { pageMetadata } from "../../lib/page-metadata";
import { ArticleList } from "./article-list";

export const metadata = pageMetadata({
  path: "/articles",
  title: "Articles",
  description:
    "Studies and guides from DataDeal: what websites do with your data, measured across the sites we scan, and how to protect yourself.",
});

/** Every article, newest first. */
export default function ArticlesPage() {
  return (
    <section className="grid gap-10 py-10 md:gap-12 md:py-16">
      <PageHeader title="Articles">
        What we learn from scanning websites, written up: studies across many
        sites, and guides to protecting your data.
      </PageHeader>
      <ArticleList articles={articles} />
    </section>
  );
}
