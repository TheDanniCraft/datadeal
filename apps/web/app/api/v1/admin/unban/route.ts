import { adminJson, staffAction } from "../../../../../lib/moderation-auth";
import { account } from "../schemas";

/** Lift an account ban. Past results stay ignored. */
export function POST(request: Request) {
  return staffAction(request, account, async (body, { user, database }) => {
    const userId =
      "userId" in body ? body.userId : await database.userIdByEmail(body.email);
    if (!userId) return adminJson({ error: "No account found" }, 404);
    await database.unban(user.id, userId);
    return adminJson({ ok: true });
  });
}
