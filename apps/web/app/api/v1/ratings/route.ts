import { database } from "../../../../lib/reports";

let cached: { at: number; body: string } | undefined;

/**
 * Every published site's headline score and grade. The extension keeps this
 * list and shows a site's rating on its icon without telling DataDeal which
 * sites are open.
 */
export async function GET() {
  if (!database) return Response.json({ code: "unavailable" }, { status: 503 });
  if (!cached || Date.now() - cached.at > 10 * 60_000) {
    const sites = await database.publishedRatings();
    cached = {
      at: Date.now(),
      body: JSON.stringify({ generatedAt: new Date().toISOString(), sites }),
    };
  }
  return new Response(cached.body, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=600",
    },
  });
}
