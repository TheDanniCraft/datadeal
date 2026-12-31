import Link from "next/link";
import { cardVariants } from "@heroui/styles";
import { articleDate, type Article } from "../../lib/articles";
import { ArticleArt } from "./article-art";

/** Article cards: picture, topic, title and summary, each linking to the article. */
export function ArticleList({
  articles,
  heading: Heading = "h2",
  featured = false,
  threeColumns = false,
}: {
  articles: readonly Article[];
  heading?: "h2" | "h3";
  /** Shows the first article across the full width. */
  featured?: boolean;
  /** Three beside each other instead of two, where there is room. */
  threeColumns?: boolean;
}) {
  return (
    <ul
      className={`grid list-none gap-5 p-0 ${threeColumns ? "md:grid-cols-3" : "md:grid-cols-2"}`}
    >
      {articles.map((article, index) => {
        const wide = featured && index === 0;
        return (
          <li key={article.slug} className={wide ? "md:col-span-2" : undefined}>
            <Link
              href={`/articles/${article.slug}`}
              className={cardVariants().base({
                className:
                  "h-full gap-0 overflow-hidden p-0 transition-colors hover:bg-surface-secondary" +
                  (wide ? " md:grid md:grid-cols-2" : ""),
              })}
            >
              <ArticleArt
                slug={article.slug}
                // Beside a long text the picture grows with it.
                className={
                  "aspect-video" + (wide ? " w-full md:min-h-full" : "")
                }
              />
              <div className="grid content-center gap-3 p-6">
                <p className="text-sm text-muted">
                  <span className="font-medium text-accent">
                    {article.topic}
                  </span>{" "}
                  · {article.minutes} min read
                </p>
                <Heading
                  className={
                    "font-semibold tracking-tight text-balance " +
                    (wide ? "text-2xl md:text-3xl" : "text-xl")
                  }
                >
                  {article.title}
                </Heading>
                <p
                  className={
                    "leading-relaxed text-muted" + (wide ? "" : " text-sm")
                  }
                >
                  {article.description}
                </p>
                <time
                  className="text-sm text-muted"
                  dateTime={article.published}
                >
                  {articleDate(article.published)}
                </time>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
