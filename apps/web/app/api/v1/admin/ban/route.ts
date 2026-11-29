import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";
import { account, reason } from "../schemas";

const input = z.union([
  z.object({ deviceId: z.uuid(), reason }),
  account.and(z.object({ reason })),
]);

/** Ban an account (with all its devices) or one device; backtracking runs. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) => {
    let target: { userId: string } | { deviceId: string };
    if ("deviceId" in body) target = { deviceId: body.deviceId };
    else {
      const userId =
        "userId" in body
          ? body.userId
          : await database.userIdByEmail(body.email);
      if (!userId) return adminJson({ error: "No account found" }, 404);
      if (userId === user.id)
        return adminJson({ error: "You can't ban yourself" }, 400);
      target = { userId };
    }
    const undone = await database.ban(user.id, target, body.reason);
    return adminJson({ ok: true, undone });
  });
}
