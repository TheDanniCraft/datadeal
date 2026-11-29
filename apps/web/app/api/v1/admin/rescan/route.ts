import { domain } from "@datadeal/contracts";
import { z } from "zod";
import { adminJson, staffAction } from "../../../../../lib/moderation-auth";

const input = z.object({ domain });

/**
 * Queue a fresh worker scan of a site and note it in the log. The "monitor"
 * source skips the cooldown, so a recent report is never reused; a scan
 * already queued or running is.
 */
export function POST(request: Request) {
  return staffAction(request, input, async (body, { user, database }) => {
    const scanId = await database.enqueue(body.domain, "monitor");
    if (!scanId)
      return adminJson({ error: "The scan queue is full. Try later." }, 503);
    await database.logRescan(user.id, body.domain, scanId);
    return adminJson({ ok: true, scanId });
  });
}
