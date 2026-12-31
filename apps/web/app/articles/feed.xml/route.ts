import { appOrigin, brand } from "@datadeal/config";
import { articles } from "../../../lib/articles";
import { authors } from "../../../lib/authors";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The articles as an RSS feed, newest first. */
export function GET() {
  const origin = appOrigin();
  const items = articles.map((article) => {
    const url = `${origin}/articles/${article.slug}`;
    return `    <item>
      <title>${escape(article.title)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <description>${escape(article.description)}</description>
      <category>${escape(article.topic)}</category>
      <dc:creator>${escape(authors[article.author].name)}</dc:creator>
      <pubDate>${new Date(article.published).toUTCString()}</pubDate>
    </item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escape(brand.name)} articles</title>
    <link>${origin}/articles</link>
    <description>What we learn from scanning websites: studies across many sites, and guides to protecting your data.</description>
    <language>en</language>
    <atom:link href="${origin}/articles/feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
  </channel>
</rss>
`,
    {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
