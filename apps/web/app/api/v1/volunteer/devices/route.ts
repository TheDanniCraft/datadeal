import { headers } from "next/headers";
import { auth } from "../../../../../lib/auth";
import { database } from "../../../../../lib/reports";
import { sameOrigin } from "../../../../../lib/same-origin";
import {
  createDeviceSecret,
  deviceToken,
  volunteerCaller,
} from "../../../../../lib/volunteer-auth";

/**
 * Starts background work mode in this browser: a device token the extension
 * keeps and sends with every job request. Only from a signed-in DataDeal page.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return Response.json({ code: "origin" }, { status: 403 });
  if (!database || !auth)
    return Response.json({ code: "unavailable" }, { status: 503 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ code: "sign_in" }, { status: 401 });
  const { secret, hash } = createDeviceSecret();
  const id = await database.createVolunteerDevice(session.user.id, hash);
  return Response.json(
    { token: deviceToken(id, secret) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Stops work mode: with a device token only that device, from the signed-in
 * page every device of the account.
 */
export async function DELETE(request: Request) {
  const caller = await volunteerCaller(request);
  if ("error" in caller)
    return Response.json({ code: caller.error }, { status: caller.status });
  await database!.revokeVolunteerDevices(caller.userId, caller.deviceId);
  return new Response(null, { status: 204 });
}
