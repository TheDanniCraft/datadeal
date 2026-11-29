import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({ flagId: z.uuid(), upheld: z.boolean() });

/** Uphold or reject a "Report a problem" flag. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) =>
    (await database.decideFlag(user.id, body.flagId, body.upheld))
      ? adminJson({ ok: true })
      : adminJson({ error: "This flag was already decided" }, 409),
  );
}
