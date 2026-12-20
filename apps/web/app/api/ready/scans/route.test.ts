import { expect, it, vi } from "vitest";
import { GET } from "./route";

const { scanningAvailable } = vi.hoisted(() => ({
  scanningAvailable: vi.fn(),
}));
vi.mock("../../../../lib/reports", () => ({ database: { scanningAvailable } }));

it("serves 200 while a worker that can scan is checking in", async () => {
  scanningAvailable.mockResolvedValueOnce(true);
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ scanning: true });
});

it("serves 503 when no worker can scan", async () => {
  scanningAvailable.mockResolvedValueOnce(false);
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ scanning: false });
});

it("serves 503 without exposing database errors", async () => {
  scanningAvailable.mockRejectedValueOnce(new Error("connection refused"));
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ scanning: false });
});
