import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "../../../../../../lib/auth";
import { pointsEnabled } from "../../../../../../lib/local-reward";
import { database } from "../../../../../../lib/reports";
import { sameOrigin } from "../../../../../../lib/same-origin";
import { networkHash } from "../../../../../../lib/volunteer-auth";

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
 * "Report a problem" on a published report. Signed-in visitors hold a stake;
 * anonymous visitors are limited per network instead.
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
  const network = session ? null : networkHash(request);
  if (!session && !network)
    return Response.json({ code: "sign_in" }, { status: 401 });
  const result = await database.flagReport(
    session ? { userId: session.user.id } : { networkHash: network! },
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
          : result.status === "limited"
            ? 429
            : 200,
  });
}
