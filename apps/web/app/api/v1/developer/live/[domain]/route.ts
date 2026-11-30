import { siteDomain } from "@datadeal/contracts";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  developerLiveCacheSeconds,
  developerLiveCachedCost,
  developerLiveScanCost,
} from "../../../../../../lib/developer-token";
import {
  authorizeDeveloperScan,
  developerScanStatusPath,
  rejectDeveloperScan as reject,
  scanResponseHeaders as headers,
} from "../../../../../../lib/developer-scan";
import { fullReportPayload } from "../../../../../../lib/published-report";
import { lookup } from "../../../../../../lib/reports";
import { pointApiUsage } from "../../../../../../lib/point-usage";

const acceptedScan = z.object({ id: z.uuid() });

function accepted(response: unknown) {
  const scan = acceptedScan.safeParse(response);
  if (!scan.success) return reject("scan_unavailable", 503);
  return Response.json(
    { ...scan.data, status: "queued" },
    {
      status: 202,
      headers: { ...headers, Location: developerScanStatusPath(scan.data.id) },
    },
  );
}

function short(required: number) {
  return Response.json(
    { code: "insufficient_points", required },
    { status: 402, headers },
  );
}

/**
 * The site as it is now. When a scan finished within the hour, its full
 * report comes back at once for the cached price; otherwise a fresh scan is
 * queued for the full price and its status endpoint returns the report.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const auth = await authorizeDeveloperScan(request);
  if (auth instanceof Response) return auth;
  const { userId } = auth;

  const parsed = siteDomain.safeParse((await params).domain);
  if (!parsed.success) return reject("invalid_domain", 400);
  const key = request.headers.get("Idempotency-Key");
  if (!key || !/^[A-Za-z0-9._:-]{1,160}$/.test(key))
    return reject("invalid_idempotency_key", 400);
  if (developerLiveScanCost === null || developerLiveCachedCost === null)
    return reject("scan_unavailable", 503);

  const { report } = await lookup(parsed.data);
  const age = report
    ? (Date.now() - new Date(report.completedAt).getTime()) / 1000
    : Infinity;
  if (report && !report.demo && age >= 0 && age < developerLiveCacheSeconds) {
    const points = developerLiveCachedCost;
    const result = await pointApiUsage(
      userId,
      {
        key,
        requestHash: createHash("sha256")
          .update(`live:cached\0${parsed.data}\0${report.id}`)
          .digest("hex"),
        points,
      },
      parsed.data,
      "live_cached",
      () => fullReportPayload(parsed.data, report.id),
    );
    switch (result.code) {
      case "applied":
      case "replayed":
        return Response.json(
          { status: "cached", ...(result.response as object) },
          {
            headers: {
              ...headers,
              "DataDeal-Points-Charged":
                result.code === "replayed" ? "0" : String(points),
              ...(result.code === "replayed" && {
                "Idempotency-Replayed": "true",
              }),
            },
          },
        );
      case "conflict":
        return reject("idempotency_conflict", 409);
      case "insufficient":
        return short(points);
    }
    return reject("scan_unavailable", 503);
  }

  const result = await pointApiUsage(
    userId,
    {
      key,
      requestHash: createHash("sha256")
        .update("scan:request\0" + parsed.data)
        .digest("hex"),
      points: developerLiveScanCost,
    },
    parsed.data,
    "scan",
  );
  switch (result.code) {
    case "applied":
    case "replayed":
      return accepted(result.response);
    case "conflict":
      return reject("idempotency_conflict", 409);
    case "insufficient":
      return short(developerLiveScanCost);
    case "daily_limit":
    case "hourly_limit": {
      const window = result.code === "daily_limit" ? 86400 : 3600;
      return reject(
        result.code,
        429,
        window - (Math.floor(Date.now() / 1000) % window),
      );
    }
    case "scan_in_progress":
      return reject(result.code, 409);
    case "domain_cooldown":
      return reject(result.code, 429, result.retryAfter);
    case "queue_full":
      return reject(result.code, 429, 60);
  }
  return reject("scan_unavailable", 503);
}
