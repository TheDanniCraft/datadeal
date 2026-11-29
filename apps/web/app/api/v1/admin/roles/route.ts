import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({
  email: z.email().max(320),
  role: z.enum(["moderator", "admin"]).nullable(),
});

/** Grant or remove a moderator or admin role. Admins only. */
export function POST(request: Request) {
  return staffAction(
    request,
    input,
    async (body, { user, database }) => {
      const userId = await database.userIdByEmail(body.email);
      if (!userId)
        return adminJson({ error: "No account with that email" }, 404);
      if (userId === user.id && body.role !== "admin")
        return adminJson(
          { error: "You can't remove your own admin role" },
          400,
        );
      await database.setAccountRole(user.id, userId, body.role);
      return adminJson({ ok: true });
    },
    { admin: true },
  );
}
