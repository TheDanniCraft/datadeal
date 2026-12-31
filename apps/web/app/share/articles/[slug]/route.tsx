import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findArticle } from "../../../../lib/articles";
import { authors } from "../../../../lib/authors";
import {
  ShareBrand,
  shareColor,
  shareImage,
} from "../../../../lib/share-image";

/** The article's illustration, made by scripts/build-article-art.mts. */
async function picture(slug: string) {
  const path = join(process.cwd(), `public/article-art/${slug}.png`);
  return existsSync(path)
    ? `data:image/png;base64,${(await readFile(path)).toString("base64")}`
    : undefined;
}

/** The link preview of an article: its title next to its illustration. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const article = findArticle((await params).slug);
  if (!article) return new Response("Not found", { status: 404 });
  const art = await picture(article.slug);
  return shareImage(
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
      }}
    >
      <ShareBrand label={article.topic} />
      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <div
          style={{
            flex: 1,
            fontSize: article.title.length > 60 ? 52 : 60,
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: -2,
          }}
        >
          {article.title}
        </div>
        {art && (
          <img
            src={art}
            alt=""
            width={544}
            height={306}
            style={{ borderRadius: 28 }}
          />
        )}
      </div>
      <div style={{ fontSize: 26, color: shareColor.muted }}>
        {`${authors[article.author].name} · ${article.minutes} min read · datadeal.app`}
      </div>
    </div>,
  );
}
