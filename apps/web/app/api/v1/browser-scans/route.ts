import { headers } from "next/headers";
import { browserScanUpload } from "@datadeal/contracts/browser-scan";
import { database } from "../../../../lib/reports";
import { auth } from "../../../../lib/auth";
import { sameOrigin, singleBrowserScan } from "../../../../lib/same-origin";

/**
 * A scan measured in a visitor's private browser window, for a site that
 * blocks the server's scanner. Published once a second person agrees.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return Response.json({ code: "origin" }, { status: 403 });
  if (!database || !auth)
    return Response.json({ code: "unavailable" }, { status: 503 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ code: "sign_in" }, { status: 401 });
  const parsed = browserScanUpload.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return Response.json({ code: "invalid" }, { status: 400 });
  const result = await database.submitBrowserScan(
    session.user.id,
    parsed.data,
    singleBrowserScan(),
  );
  return Response.json(result, {
    status: result.status === "duplicate" ? 409 : 202,
  });
}
