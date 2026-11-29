import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({ deviceId: z.uuid() });

/** Give a device a fresh start; its spot-check record stays. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) => {
    await database.resetDeviceTrust(user.id, body.deviceId);
    return adminJson({ ok: true });
  });
}
