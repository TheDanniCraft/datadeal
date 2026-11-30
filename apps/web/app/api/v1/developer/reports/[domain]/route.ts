import { siteDomain } from "@datadeal/contracts";
import { createHash, randomUUID } from "node:crypto";
import {
  developerApiPreview,
  developerBasicReportCost,
  developerFullReportCost,
  readDeveloperToken,
} from "../../../../../../lib/developer-token";
import {
  fullReportPayload,
  publishedReportPayload,
} from "../../../../../../lib/published-report";
import { database } from "../../../../../../lib/reports";
import { pointApiUsage } from "../../../../../../lib/point-usage";

const headers = { "Cache-Control": "private, no-store" };

/**
 * A site's latest published report. `?detail=basic` (the default) is the
 * public summary; `?detail=full` adds the complete scan record. Every read is
 * charged; an Idempotency-Key makes a retry replay the same response for free.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(request.url).hostname,
  );
  if (!developerApiPreview || !local || !database)
    return new Response(null, { status: 404, headers });

  const token = readDeveloperToken(request.headers.get("Authorization"));
  const verified =
    token && (await database.verifyApiToken(token.id, token.hash));
  if (!verified)
    return Response.json(
      { code: "invalid_token" },
      { status: 401, headers: { ...headers, "WWW-Authenticate": "Bearer" } },
    );
  if ("retryAfter" in verified)
    return Response.json(
      { code: "rate_limit" },
      {
        status: 429,
        headers: { ...headers, "Retry-After": String(verified.retryAfter) },
      },
    );
  if (verified.scope !== "reports:read")
    return Response.json(
      { code: "insufficient_scope" },
      { status: 403, headers },
    );

  const parsed = siteDomain.safeParse((await params).domain);
  if (!parsed.success)
    return Response.json({ code: "invalid_domain" }, { status: 400, headers });
  const detail = new URL(request.url).searchParams.get("detail") ?? "basic";
  if (detail !== "basic" && detail !== "full")
    return Response.json({ code: "invalid_detail" }, { status: 400, headers });

  const given = request.headers.get("Idempotency-Key");
  if (given !== null && !/^[A-Za-z0-9._:-]{1,160}$/.test(given))
    return Response.json(
      { code: "invalid_idempotency_key" },
      { status: 400, headers },
    );
  const points =
    detail === "full" ? developerFullReportCost : developerBasicReportCost;
  if (points === null)
    return Response.json(
      { code: "paid_read_unavailable" },
      { status: 503, headers },
    );
  const charge = {
    // Without a key every read is its own charge.
    key: given ?? "read:" + randomUUID(),
    requestHash: createHash("sha256")
      .update(`report:${detail}\0${parsed.data}`)
      .digest("hex"),
    points,
  };

  const load = async () => {
    const payload =
      detail === "full"
        ? await fullReportPayload(parsed.data)
        : await publishedReportPayload(parsed.data);
    return payload?.report && !payload.report.demo ? payload : null;
  };
  const result = await pointApiUsage(
    verified.userId,
    charge,
    parsed.data,
    detail === "full" ? "report_full" : "report_read",
    load,
  );
  if (result.code === "report_unavailable")
    return Response.json(
      { code: "report_unavailable" },
      { status: 404, headers },
    );
  if (result.code === "conflict")
    return Response.json(
      { code: "idempotency_conflict" },
      { status: 409, headers },
    );
  if (result.code === "insufficient")
    return Response.json(
      { code: "insufficient_points", required: points },
      { status: 402, headers },
    );
  if (result.code === "applied" || result.code === "replayed")
    return Response.json(result.response, {
      headers: {
        ...headers,
        "DataDeal-Points-Charged":
          result.code === "replayed" ? "0" : String(points),
        ...(result.code === "replayed" && { "Idempotency-Replayed": "true" }),
      },
    });
  return Response.json(
    { code: "point_debit_unavailable" },
    { status: 503, headers },
  );
}
