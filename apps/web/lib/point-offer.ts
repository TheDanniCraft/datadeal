import { appOrigin } from "@datadeal/config";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import {
  createRewardHolder,
  rewardHolder,
  rewardCookie,
  offerBrowserCookie,
  offerBrowserHash,
  localPointsEnabled,
  pointsEnabled,
} from "./local-reward";
import { database } from "./reports";

export const privateHeaders = { "Cache-Control": "private,no-store" };
export function localPointsRequest(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (
    !localPointsEnabled() ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  )
    return 404;
  if (!origin || !URL.canParse(origin)) return 403;
  const caller = new URL(origin);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(caller.hostname) ||
    caller.protocol !== url.protocol ||
    caller.port !== url.port ||
    (caller.host !== url.host && caller.host !== request.headers.get("host"))
  )
    return 403;
  return 0;
}
/**
 * Guard for point spending (boosts, unlocks, watches) that must also work in
 * production: points on, and the call comes from the configured app origin.
 * Locally with sample ads it falls back to the loopback check above.
 */
export function pointsRequest(request: Request) {
  if (!pointsEnabled()) return 404;
  if (localPointsEnabled()) return localPointsRequest(request);
  const configured = appOrigin();
  const origin = request.headers.get("origin");
  if (!configured || !URL.canParse(configured)) return 404;
  if (!origin || origin !== new URL(configured).origin) return 403;
  return 0;
}
/** The browser an offer was reserved in, or null when it never reserved one. */
export async function guestBrowserHash() {
  return offerBrowserHash((await cookies()).get(offerBrowserCookie)?.value);
}
export async function pointActor() {
  const jar = await cookies();
  const session = await auth?.api.getSession({ headers: await headers() });
  const existing = jar.get(offerBrowserCookie)?.value;
  const raw = offerBrowserHash(existing)
    ? existing!
    : randomBytes(32).toString("base64url");
  return {
    actor: {
      userId: session?.user.id ?? null,
      browserHash: offerBrowserHash(raw),
    },
    raw,
  };
}
export function rememberBrowser(response: NextResponse, value: string) {
  response.cookies.set(offerBrowserCookie, value, {
    path: "/",
    sameSite: "strict",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30,
  });
}
export async function handlePointAction(
  id: string,
  command:
    | "status"
    | "complete"
    | "claim"
    | "open"
    | "chooseFlight"
    | "launch"
    | "bank"
    | "continue",
  input: { target?: number | null; host?: string; scanId?: string } = {},
) {
  if (!database) return NextResponse.json({}, { status: 503 });
  const { actor } = await pointActor();
  const value = createRewardHolder(id);
  // Only completion/open can mint a grant. Its holder must be bound to its own scan.
  const status =
    command === "open"
      ? await database.reportOfferAction(id, actor, "status")
      : null;
  const scanId = input.scanId ?? status?.reward?.scanId;
  const holder = scanId ? rewardHolder(scanId, value) : null;
  // A claim only collects what Google's callback already settled.
  const result = await database.reportOfferAction(
    id,
    actor,
    command === "claim" ? "status" : command,
    {
      ...input,
      grantHash: holder?.holderHash,
    },
  );
  if (result.code !== "ok")
    return NextResponse.json(
      { code: result.code },
      {
        status:
          result.code === "missing"
            ? 404
            : result.code === "forbidden"
              ? 403
              : 409,
        headers: privateHeaders,
      },
    );
  const reward = result.reward;
  const response =
    (command === "complete" || command === "claim") &&
    reward.state === "unlocked"
      ? new NextResponse(null, { status: 204, headers: privateHeaders })
      : NextResponse.json(reward, { headers: privateHeaders });
  if (
    reward.state === "unlocked" &&
    reward.scanId &&
    (command === "open" || command === "complete" || command === "claim")
  )
    response.cookies.set(rewardCookie(reward.scanId), value, {
      path: "/",
      sameSite: "strict",
      httpOnly: true,
      maxAge: 86400,
    });
  return response;
}
