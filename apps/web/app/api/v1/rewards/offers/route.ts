import { z } from "zod";
import { domain, siteDomain } from "@datadeal/contracts";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { scanClientKey } from "../../../../../lib/scan-limit";
import { scanRefusal } from "../../../../../lib/scan-refusal";
import { database } from "../../../../../lib/reports";
import {
  handlePointAction,
  pointsRequest,
  pointActor,
  privateHeaders,
  rememberBrowser,
} from "../../../../../lib/point-offer";
import {
  rewardCookie,
  guestReportHolders,
  hasLocalReward,
  liveRewardsConfigured,
  liveRewardsEnabled,
  localPointsEnabled,
  rewardedAdUnit,
} from "../../../../../lib/local-reward";

const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("reserve"),
    host: domain,
    scanId: z.uuid(),
    offer: z.enum(["unlock", "flight", "choice"]),
  }),
  // A flight earned on the points page, tied to no report.
  z.object({ action: z.literal("reserveFlight") }),
  // A guest's ad that pays for one scan.
  z.object({ action: z.literal("reserveScan"), host: siteDomain }),
  z.object({
    action: z.literal("spend"),
    host: domain,
    scanId: z.uuid(),
    spendPoints: z.literal(true),
  }),
  z.object({
    action: z.enum([
      "status",
      "claim",
      "open",
      "chooseFlight",
      "launch",
      "bank",
      "continue",
    ]),
    id: z.uuid(),
    target: z.number().int().min(1).max(1000).nullable().optional(),
  }),
]);
export async function POST(request: Request) {
  // Spending points works wherever points are on. New ad offers need an ad
  // unit; rewards already earned stay usable while it is switched off.
  const guard = pointsRequest(request);
  if (guard || !database) return new Response(null, { status: guard || 503 });
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const params = input.data;
  const reserving =
    params.action === "reserve" ||
    params.action === "reserveFlight" ||
    params.action === "reserveScan";
  if (
    params.action !== "spend" &&
    !(reserving
      ? rewardedAdUnit()
      : localPointsEnabled() || liveRewardsConfigured())
  )
    return new Response(null, { status: 404 });
  if (reserving && liveRewardsEnabled()) {
    const client = scanClientKey(request);
    if (!client) return new Response(null, { status: 503 });
    if (!(await database.rewardOfferAllowed(client)))
      return new Response(null, { status: 429 });
  }
  if (params.action === "reserve") {
    const { actor, raw } = await pointActor();
    const id = await database.createReportOffer(
      params.host,
      params.scanId,
      params.offer,
      actor,
    );
    if (!id) return new Response(null, { status: 404 });
    const response = NextResponse.json({ id }, { headers: privateHeaders });
    rememberBrowser(response, raw);
    return response;
  }
  if (params.action === "reserveFlight") {
    const { actor, raw } = await pointActor();
    const id = await database.createFlightOffer(actor);
    if (!id) return new Response(null, { status: 401 });
    const response = NextResponse.json({ id }, { headers: privateHeaders });
    rememberBrowser(response, raw);
    return response;
  }
  if (params.action === "reserveScan") {
    const { actor, raw } = await pointActor();
    // Accounts pay with points, which they can also earn from ads.
    if (actor.userId || !actor.browserHash)
      return new Response(null, { status: 409 });
    if (!(await database.scanningAvailable()))
      return NextResponse.json(
        { code: "paused" },
        { status: 503, headers: privateHeaders },
      );
    const client = scanClientKey(request);
    if (process.env.NODE_ENV === "production" && !client)
      return new Response(null, { status: 503 });
    const result = await database.reserveGuestScan(
      params.host,
      actor.browserHash,
      client,
      scanClientKey(request, "day"),
    );
    if (result.code !== "reserved")
      return scanRefusal(result) ?? new Response(null, { status: 503 });
    const response = NextResponse.json(
      { id: result.id },
      { headers: privateHeaders },
    );
    rememberBrowser(response, raw);
    return response;
  }
  if (params.action === "spend") {
    const { actor } = await pointActor();
    if (!actor.userId) return new Response(null, { status: 401 });
    const jar = await cookies();
    if (
      hasLocalReward(params.scanId, jar.get(rewardCookie(params.scanId))?.value)
    )
      return NextResponse.json({ code: "owned" }, { headers: privateHeaders });
    const guests = guestReportHolders(jar.getAll());
    await database.reportPointWallet(actor.userId);
    const code = await database.spendOnReport(
      params.host,
      params.scanId,
      actor.userId,
      guests,
    );
    return NextResponse.json(
      { code },
      {
        status:
          code === "insufficient" ? 409 : code === "unavailable" ? 404 : 200,
        headers: privateHeaders,
      },
    );
  }
  return handlePointAction(params.id, params.action, { target: params.target });
}
