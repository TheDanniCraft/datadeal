import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "../../../../../../lib/auth";
import { pointsEnabled } from "../../../../../../lib/local-reward";
import { database } from "../../../../../../lib/reports";
import { sameOrigin } from "../../../../../../lib/same-origin";

const body = z
  .object({
    reason: z.enum(["score_wrong", "behaves_differently", "other"]),
    note: z.string().trim().max(1000).optional(),
  })
  // "Something else" needs a description.
  .refine((value) => value.reason !== "other" || Boolean(value.note), {
    path: ["note"],
  });

/**
 * "Report a problem" on a published report. Reporting needs an account and,
 * with points on, the full stake: anonymous reports were trivially multiplied
 * through proxies.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ scanId: string }> },
) {
  if (!sameOrigin(request))
    return Response.json({ code: "origin" }, { status: 403 });
  if (!database || !auth)
    return Response.json({ code: "unavailable" }, { status: 503 });
  const session = await auth.api.getSession({ headers: await headers() });
  const scanId = z.uuid().safeParse((await params).scanId);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!scanId.success || !parsed.success)
    return Response.json({ code: "invalid" }, { status: 400 });
  if (!session) return Response.json({ code: "sign_in" }, { status: 401 });
  const result = await database.flagReport(
    session.user.id,
    scanId.data,
    parsed.data.reason,
    parsed.data.note || null,
    pointsEnabled(),
  );
  return Response.json(result, {
    status:
      result.status === "not_found"
        ? 404
        : result.status === "duplicate"
          ? 409
          : result.status === "insufficient"
            ? 402
            : 200,
  });
}
