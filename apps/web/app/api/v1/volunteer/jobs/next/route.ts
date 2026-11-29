import { database } from "../../../../../../lib/reports";
import { volunteerCaller } from "../../../../../../lib/volunteer-auth";

/**
 * Work mode: the next site for this person's browser to measure, from the
 * same queue as the worker. 204 when nothing needs a browser right now.
 */
export async function POST(request: Request) {
  const caller = await volunteerCaller(request);
  if ("error" in caller)
    return Response.json({ code: caller.error }, { status: caller.status });
  const next = await database!.nextVolunteerJob(
    caller.userId,
    caller.deviceId,
    caller.networkHash ?? undefined,
  );
  if (next.status === "none") return new Response(null, { status: 204 });
  // The job doesn't say whether the worker will check it.
  const { id, domain, expiresAt } = next.job;
  return Response.json(
    { id, domain, expiresAt },
    { headers: { "Cache-Control": "no-store" } },
  );
}
