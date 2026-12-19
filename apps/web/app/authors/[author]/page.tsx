import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { appOrigin } from "@datadeal/config";
import { PageHeader } from "../../page-header";
import { articles } from "../../../lib/articles";
import {
  authorPath,
  authors,
  findAuthor,
  type AuthorSlug,
} from "../../../lib/authors";
import { pageMetadata } from "../../../lib/page-metadata";
import { textLink } from "../../../lib/link-style";
import { ArticleList } from "../../articles/article-list";

export function generateStaticParams() {
  return Object.keys(authors).map((author) => ({ author }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ author: string }>;
}): Promise<Metadata> {
  const slug = (await params).author;
  const author = findAuthor(slug);
  if (!author) return {};
  return pageMetadata({
    path: authorPath(slug as AuthorSlug),
    title: author.name,
    description: `${author.role}. ${author.bio[0]}`,
    image: "/share/about",
  });
}

/** Who wrote DataDeal's articles, and everything they wrote. */
export default async function AuthorPage({
  params,
}: {
  params: Promise<{ author: string }>;
}) {
  const slug = (await params).author;
  const author = findAuthor(slug);
  if (!author) notFound();
  const written = articles.filter((article) => article.author === slug);
  const url = appOrigin() + authorPath(slug as AuthorSlug);
  // Tells search engines this page is about a person, and where else they are.
  const structured = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    mainEntity: {
      "@type": "Person",
      name: author.name,
      jobTitle: author.role,
      url,
      sameAs: author.links.map(([, href]) => href),
    },
  };
  return (
    <section className="grid gap-10 py-10 md:gap-12 md:py-16">
      <script
        type="application/ld+json"
        // A fixed object of our own text, so nothing in it can close the tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <PageHeader title={author.name}>{author.role}</PageHeader>
      <div className="max-w-prose space-y-4 leading-relaxed">
        {author.bio.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p>
          {author.links.map(([label, href]) => (
            <a
              key={href}
              className={textLink}
              href={href}
              rel="noopener noreferrer me"
              target="_blank"
            >
              {label}
            </a>
          ))}
        </p>
      </div>
      {written.length > 0 && (
        <div className="grid gap-6">
          <h2 className="text-2xl font-semibold tracking-tight">Articles</h2>
          <ArticleList articles={written} heading="h3" />
        </div>
      )}
    </section>
  );
}
