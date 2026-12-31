import { z } from "zod";
import { findArticle } from "../../../../../../lib/articles";
import { heartsPerVisit } from "../../../../../../lib/article-hearts";
import { database } from "../../../../../../lib/reports";
import { sameOrigin } from "../../../../../../lib/same-origin";

const body = z.strictObject({
  hearts: z.number().int().min(1).max(heartsPerVisit),
});
const headers = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ slug: string }> };

/**
 * Requests accepted per minute, over all readers. Telling readers apart would
 * take an address or an ID, which a heart isn't worth.
 */
const perMinute = 120;
let minute = 0;
let requests = 0;

/** How many hearts readers gave an article so far. */
export async function GET(_: Request, { params }: Context) {
  const article = findArticle((await params).slug);
  if (!article) return new Response(null, { status: 404 });
  if (!database) return new Response(null, { status: 503 });
  return Response.json(
    { hearts: await database.articleHearts(article.slug) },
    { headers },
  );
}

/** Adds the hearts a reader just gave. */
export async function POST(request: Request, { params }: Context) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const article = findArticle((await params).slug);
  if (!article) return new Response(null, { status: 404 });
  if (!database) return new Response(null, { status: 503 });
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) [minute, requests] = [now, 0];
  if (++requests > perMinute) return new Response(null, { status: 429 });
  return Response.json(
    {
      hearts: await database.addArticleHearts(article.slug, input.data.hearts),
    },
    { headers },
  );
}
