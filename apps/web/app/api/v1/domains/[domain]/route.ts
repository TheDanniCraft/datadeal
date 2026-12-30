import { appOrigin } from "@datadeal/config";
import { domain, siteDomain } from "@datadeal/contracts";
import { createHash, randomUUID } from "node:crypto";
import { database } from "../../../../../lib/reports";
import { auth } from "../../../../../lib/auth";
import { publishedReportPayload } from "../../../../../lib/published-report";

import { scanClientKey } from "../../../../../lib/scan-limit";
import { pointsEnabled } from "../../../../../lib/points-flag";
import { guestBrowserHash } from "../../../../../lib/point-offer";
import { scanRefusal } from "../../../../../lib/scan-refusal";

type Context = { params: Promise<{ domain: string }> };

export async function GET(_request: Request, { params }: Context) {
  const parsed = siteDomain.safeParse((await params).domain);
  if (!parsed.success)
    return Response.json({ error: "Invalid domain" }, { status: 400 });
  return Response.json(await publishedReportPayload(parsed.data));
}

export async function POST(request: Request, { params }: Context) {
  const incoming = new URL(request.url);
  const configured = new URL(appOrigin());
  const origin = request.headers.get("origin");
  const loopback = (host: string) =>
    ["localhost", "127.0.0.1", "[::1]"].includes(host);
  const localAlias =
    process.env.NODE_ENV === "development" &&
    origin === incoming.origin &&
    loopback(incoming.hostname) &&
    loopback(configured.hostname) &&
    incoming.port === configured.port &&
    incoming.protocol === configured.protocol;
  if (origin !== configured.origin && !localAlias) {
    return Response.json(
      { code: "origin", error: "Invalid origin" },
      { status: 403 },
    );
  }
  const parsed = siteDomain.safeParse((await params).domain);
  if (!parsed.success)
    return Response.json({ error: "Invalid domain" }, { status: 400 });
  if (!database)
    return Response.json(
      { code: "unavailable", error: "Scan queue unavailable" },
      { status: 503 },
    );
  const session = await auth?.api.getSession({ headers: request.headers });
  const userId = session?.user.id;
  // A scan costs the requester: Pro's included monthly scans first, then
  // points. Guests pay with a rewarded ad, or sign in.
  const guest = pointsEnabled() && !userId ? await guestBrowserHash() : null;
  if (
    pointsEnabled() &&
    !userId &&
    !(guest && (await database.hasGuestScan(parsed.data, guest)))
  )
    return Response.json(
      { code: "sign_in", error: "Sign in to request a scan" },
      { status: 401 },
    );
  // While no worker can scan, a paid request would wait without ever being
  // run or refunded: take nothing and say so.
  if (pointsEnabled() && !(await database.scanningAvailable()))
    return Response.json(
      { code: "paused", error: "Scanning is paused" },
      { status: 503 },
    );
  const client = scanClientKey(request);
  if (process.env.NODE_ENV === "production" && !userId && !client) {
    return Response.json(
      {
        code: "unavailable",
        error: "Guest scan requests are temporarily unavailable",
      },
      { status: 503 },
    );
  }
  const pro = Boolean(userId && (await database.hasPro(userId)));
  const daily = pro
    ? null
    : userId
      ? "daily:account:" + createHash("sha256").update(userId).digest("hex")
      : scanClientKey(request, "day");
  const body = (await request.json().catch(() => null)) as {
    requestId?: unknown;
  } | null;
  const requestId =
    typeof body?.requestId === "string" &&
    /^[0-9a-f-]{36}$/i.test(body.requestId)
      ? body.requestId
      : randomUUID();
  const result =
    pointsEnabled() && userId
      ? await database.requestPointRefresh(
          userId,
          parsed.data,
          requestId,
          client,
          daily,
          pro,
        )
      : guest
        ? await database.redeemGuestScan(parsed.data, guest, client, daily)
        : await database.requestScan(parsed.data, client, daily, userId);
  if (result.code === "insufficient_points")
    return Response.json(
      { code: result.code, error: "Not enough points" },
      { status: 402 },
    );
  if (result.code === "no_ticket")
    return Response.json(
      { code: "sign_in", error: "Sign in to request a scan" },
      { status: 401 },
    );
  if (result.code === "conflict")
    return Response.json(
      { code: result.code, error: "Request id reused" },
      { status: 409 },
    );
  if (result.code === "accepted" || result.code === "refunded")
    return Response.json(
      { id: result.id, points: "points" in result ? result.points : 0 },
      { status: 202 },
    );
  return (
    scanRefusal(result) ??
    Response.json(
      { code: "unavailable", error: "Scan queue unavailable" },
      { status: 503 },
    )
  );
}
