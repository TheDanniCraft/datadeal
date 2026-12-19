import Link from "next/link";
import { cardVariants } from "@heroui/styles";
import { articleDate, type Article } from "../../lib/articles";

/** Article cards: topic, date, title and summary, each linking to the article. */
export function ArticleList({
  articles,
  heading: Heading = "h2",
}: {
  articles: readonly Article[];
  heading?: "h2" | "h3";
}) {
  return (
    <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
      {articles.map((article) => (
        <li key={article.slug}>
          <Link
            href={`/articles/${article.slug}`}
            className={cardVariants().base({
              className:
                "h-full content-start gap-3 p-6 transition-colors hover:bg-surface-secondary",
            })}
          >
            <p className="text-sm text-muted">
              {article.topic} ·{" "}
              <time dateTime={article.published}>
                {articleDate(article.published)}
              </time>
            </p>
            <Heading className="text-xl font-semibold tracking-tight">
              {article.title}
            </Heading>
            <p className="text-sm leading-relaxed text-muted">
              {article.description}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
