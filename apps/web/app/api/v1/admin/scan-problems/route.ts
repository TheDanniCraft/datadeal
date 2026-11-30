import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({
  id: z.uuid(),
  status: z.enum(["fixed", "dismissed"]),
});

/** Close a problem the scanner reported about itself. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) =>
    (await database.decideScanProblem(user.id, body.id, body.status))
      ? adminJson({ ok: true })
      : adminJson({ error: "This problem was already closed" }, 409),
  );
}
