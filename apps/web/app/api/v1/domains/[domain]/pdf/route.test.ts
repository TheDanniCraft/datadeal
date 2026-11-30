import { beforeEach, expect, it, vi } from "vitest";
import { demos } from "../../../../../../lib/fixtures";
import { GET } from "./route";

const { getSession, hasPro, archivedReports } = vi.hoisted(() => ({
  getSession: vi.fn(),
  hasPro: vi.fn(),
  archivedReports: vi.fn(),
}));

vi.mock("../../../../../../lib/auth", () => ({
  auth: { api: { getSession } },
}));
vi.mock("../../../../../../lib/reports", () => ({
  database: { hasPro, archivedReports },
}));

// A published, non-demo snapshot built from the bundled fixture.
const report = { ...demos[2]!, demo: false };
const { id, domain } = report;
const download = (scan: string = id) =>
  GET(
    new Request(
      `https://datadeal.example/api/v1/domains/${domain}/pdf?scan=${scan}`,
    ),
    { params: Promise.resolve({ domain }) },
  );

beforeEach(() => {
  vi.resetAllMocks();
});

it("refuses guests and accounts without Pro before reading the report", async () => {
  getSession
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ user: { id: "free" } });
  hasPro.mockResolvedValue(false);
  expect((await download()).status).toBe(401);
  const denied = await download();
  expect(denied.status).toBe(403);
  expect(denied.headers.get("Cache-Control")).toBe("private, no-store");
  expect(hasPro).toHaveBeenCalledWith("free");
  expect(archivedReports).not.toHaveBeenCalled();
});

it("rejects malformed references and returns 404 for missing or demo reports", async () => {
  getSession.mockResolvedValue({ user: { id: "pro" } });
  hasPro.mockResolvedValue(true);
  expect((await download("invalid")).status).toBe(400);
  expect(archivedReports).not.toHaveBeenCalled();
  archivedReports.mockResolvedValueOnce([]);
  expect((await download()).status).toBe(404);
  archivedReports.mockResolvedValueOnce([
    { report: { ...report, demo: true } },
  ]);
  expect((await download()).status).toBe(404);
});

it("renders the requested snapshot as a PDF for Pro", async () => {
  getSession.mockResolvedValue({ user: { id: "pro" } });
  hasPro.mockResolvedValue(true);
  archivedReports.mockResolvedValue([{ report }]);
  const response = await download();
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Content-Disposition")).toBe(
    `attachment; filename="datadeal-${domain}-${report.completedAt.slice(0, 10)}.pdf"`,
  );
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  expect(archivedReports).toHaveBeenCalledWith(domain, id, false);
}, 30_000);
