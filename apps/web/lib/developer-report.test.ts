import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";

const { database, publishedReportPayload, fullReportPayload, lookup } =
  vi.hoisted(() => ({
    database: {
      verifyApiToken: vi.fn(),
      apiCreditReplay: vi.fn(),
      creemApiReplay: vi.fn(),
      pointApiReplay: vi.fn(),
      chargeApiPoints: vi.fn(),
    },
    publishedReportPayload: vi.fn(),
    fullReportPayload: vi.fn(),
    lookup: vi.fn(),
  }));

vi.mock("./reports", () => ({ database, lookup }));
vi.mock("./published-report", () => ({
  publishedReportPayload,
  fullReportPayload,
}));
vi.mock("./developer-token", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./developer-token")>()),
  developerApiPreview: true,
  developerBasicReportCost: 10,
  developerFullReportCost: 150,
  developerLiveScanCost: 250,
  developerLiveCachedCost: 50,
}));

import { GET } from "../app/api/v1/developer/reports/[domain]/route";
import { POST as live } from "../app/api/v1/developer/live/[domain]/route";

const token = "dd_be935bd2-7986-4c95-b02a-761c2529a338." + "a".repeat(43);
const basic = { domain: "example.com", report: { demo: false, score: 85 } };
const full = { ...basic, full: { scan: { id: "scan" }, ratings: {} } };
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

function read(detail?: string, key?: string) {
  return GET(
    new Request(
      "http://127.0.0.1/api/v1/developer/reports/example.com" +
        (detail ? "?detail=" + detail : ""),
      {
        headers: {
          Authorization: "Bearer " + token,
          ...(key && { "Idempotency-Key": key }),
        },
      },
    ),
    { params: Promise.resolve({ domain: "example.com" }) },
  );
}

function requestLive(key = "live-1") {
  return live(
    new Request("http://127.0.0.1/api/v1/developer/live/example.com", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Idempotency-Key": key },
    }),
    { params: Promise.resolve({ domain: "example.com" }) },
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  database.verifyApiToken.mockResolvedValue({
    userId: "owner",
    scope: "reports:read",
  });
  database.apiCreditReplay.mockResolvedValue(null);
  database.creemApiReplay.mockResolvedValue(null);
  database.pointApiReplay.mockResolvedValue(null);
  database.chargeApiPoints.mockImplementation(
    async (_user, _charge, _host, _kind, payload) => ({
      code: "applied",
      response: payload,
    }),
  );
  publishedReportPayload.mockResolvedValue(basic);
  fullReportPayload.mockResolvedValue(full);
});

it("charges 10 points for a basic report and 150 for a full one", async () => {
  const response = await read();
  expect(response.status).toBe(200);
  expect(response.headers.get("DataDeal-Points-Charged")).toBe("10");
  expect(await response.json()).toEqual(basic);
  expect(database.chargeApiPoints).toHaveBeenLastCalledWith(
    "owner",
    expect.objectContaining({
      points: 10,
      requestHash: hash("report:basic\0example.com"),
    }),
    "example.com",
    "report_read",
    basic,
  );
  const detailed = await read("full", "req-full");
  expect(detailed.headers.get("DataDeal-Points-Charged")).toBe("150");
  expect(await detailed.json()).toEqual(full);
  expect(database.chargeApiPoints).toHaveBeenLastCalledWith(
    "owner",
    {
      key: "req-full",
      points: 150,
      requestHash: hash("report:full\0example.com"),
    },
    "example.com",
    "report_full",
    full,
  );
  expect((await read("everything")).status).toBe(400);
});

it("charges every read without a key, and replays a keyed one for free", async () => {
  await read();
  await read();
  const keys = database.chargeApiPoints.mock.calls.map(
    ([, charge]) => charge.key,
  );
  expect(keys[0]).not.toBe(keys[1]);
  database.pointApiReplay.mockResolvedValueOnce({
    code: "replayed",
    response: basic,
  });
  const replay = await read(undefined, "req-1");
  expect(replay.headers.get("Idempotency-Replayed")).toBe("true");
  expect(replay.headers.get("DataDeal-Points-Charged")).toBe("0");
  expect(database.chargeApiPoints).toHaveBeenCalledTimes(2);
});

it("costs nothing without a report, and reports a short balance", async () => {
  publishedReportPayload.mockResolvedValueOnce({ report: null });
  expect((await read()).status).toBe(404);
  expect(database.chargeApiPoints).not.toHaveBeenCalled();
  database.chargeApiPoints.mockResolvedValueOnce({ code: "insufficient" });
  const short = await read("full");
  expect(short.status).toBe(402);
  expect(await short.json()).toEqual({
    code: "insufficient_points",
    required: 150,
  });
});

it("answers a live request from a scan within the hour for 50 points", async () => {
  database.verifyApiToken.mockResolvedValue({
    userId: "owner",
    scope: "scans:request",
  });
  lookup.mockResolvedValue({
    report: {
      id: "recent-scan",
      demo: false,
      completedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
    },
  });
  const response = await requestLive();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "cached", ...full });
  expect(response.headers.get("DataDeal-Points-Charged")).toBe("50");
  expect(fullReportPayload).toHaveBeenCalledWith("example.com", "recent-scan");
  expect(database.chargeApiPoints).toHaveBeenCalledWith(
    "owner",
    {
      key: "live-1",
      points: 50,
      requestHash: hash("live:cached\0example.com\0recent-scan"),
    },
    "example.com",
    "live_cached",
    full,
  );
});

it("queues a fresh scan for 250 points when the last one is older", async () => {
  database.verifyApiToken.mockResolvedValue({
    userId: "owner",
    scope: "scans:request",
  });
  lookup.mockResolvedValue({
    report: {
      id: "old-scan",
      demo: false,
      completedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    },
  });
  const id = "6f1d2c3b-4a59-4e6f-8a7b-9c0d1e2f3a4b";
  database.chargeApiPoints.mockResolvedValueOnce({
    code: "applied",
    response: { id },
  });
  const accepted = await requestLive();
  expect(accepted.status).toBe(202);
  expect(await accepted.json()).toEqual({ id, status: "queued" });
  expect(accepted.headers.get("Location")).toBe(
    "/api/v1/developer/scans/status/" + id,
  );
  expect(database.chargeApiPoints).toHaveBeenCalledExactlyOnceWith(
    "owner",
    {
      key: "live-1",
      points: 250,
      requestHash: hash("scan:request\0example.com"),
    },
    "example.com",
    "scan",
    null,
  );
  database.chargeApiPoints.mockResolvedValueOnce({ code: "insufficient" });
  const short = await requestLive("live-2");
  expect(short.status).toBe(402);
  expect(await short.json()).toEqual({
    code: "insufficient_points",
    required: 250,
  });
  database.chargeApiPoints.mockResolvedValueOnce({ code: "queue_full" });
  expect((await requestLive("live-3")).status).toBe(429);
});
