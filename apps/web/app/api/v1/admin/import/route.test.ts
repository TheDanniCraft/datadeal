import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { database } = vi.hoisted(() => ({
  database: {
    importScan: vi.fn(),
    setVendorCompanies: vi.fn(),
    refreshSiteFacts: vi.fn(),
  },
}));
vi.mock("../../../../../lib/reports", () => ({ database }));

const token = "t".repeat(40);
const send = (auth?: string, body: unknown = { report: {} }) =>
  POST(
    new Request("https://datadeal.app/api/v1/admin/import", {
      method: "POST",
      headers: auth ? { Authorization: auth } : {},
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  database.refreshSiteFacts.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

it("does not exist without a configured token", async () => {
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", "");
  expect((await send("Bearer " + token)).status).toBe(404);
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", "short");
  expect((await send("Bearer short")).status).toBe(404);
  expect(database.importScan).not.toHaveBeenCalled();
});

it("rejects a wrong or missing token", async () => {
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", token);
  expect((await send()).status).toBe(401);
  expect((await send("Bearer " + "x".repeat(40))).status).toBe(401);
  expect(database.importScan).not.toHaveBeenCalled();
});

it("imports the report and the vendor companies", async () => {
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", token);
  database.importScan.mockResolvedValue({ code: "imported", id: "scan-1" });
  const response = await send("Bearer " + token, {
    report: { id: "local" },
    companies: [{ vendor: "Google Tag Manager", company: "Google" }],
  });
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ id: "scan-1" });
  expect(database.setVendorCompanies).toHaveBeenCalledWith(
    new Map([["Google Tag Manager", "Google"]]),
    "import",
  );
  expect(database.refreshSiteFacts).toHaveBeenCalled();
});
