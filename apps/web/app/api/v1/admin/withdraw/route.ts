import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";
import { reason } from "../schemas";

const input = z.object({ scanId: z.uuid(), reason });

/** Take a report off the site. */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) =>
    (await database.withdrawReport(user.id, body.scanId, body.reason))
      ? adminJson({ ok: true })
      : adminJson({ error: "This report is not published" }, 409),
  );
}
