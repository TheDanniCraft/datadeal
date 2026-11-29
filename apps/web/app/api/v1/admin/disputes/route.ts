import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({
  scanId: z.uuid(),
  outcome: z.enum(["confirmed", "rechecking"]),
});

/** Close a dispute (the report stands) or keep it open for more re-checks. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) => {
    await database.resolveDispute(user.id, body.scanId, body.outcome);
    return adminJson({ ok: true });
  });
}
