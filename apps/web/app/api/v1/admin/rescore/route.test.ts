import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { database } = vi.hoisted(() => ({
  database: {
    refreshInventoryPhases: vi.fn(),
    refreshSiteFacts: vi.fn(),
  },
}));
vi.mock("../../../../../lib/reports", () => ({ database }));

const token = "t".repeat(40);
const send = (auth?: string, query = "") =>
  POST(
    new Request("https://datadeal.app/api/v1/admin/rescore" + query, {
      method: "POST",
      headers: auth ? { Authorization: auth } : {},
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  database.refreshSiteFacts.mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

it("does not exist without a token and refuses a wrong one", async () => {
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", "");
  expect((await send("Bearer " + token)).status).toBe(404);
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", token);
  expect((await send("Bearer wrong")).status).toBe(401);
  expect(database.refreshInventoryPhases).not.toHaveBeenCalled();
});

it("dry-runs by default and applies only when asked", async () => {
  vi.stubEnv("DATADEAL_IMPORT_TOKEN", token);
  database.refreshInventoryPhases.mockResolvedValue({
    reports: 3,
    changes: [],
    applied: false,
  });
  expect((await send("Bearer " + token)).status).toBe(200);
  expect(database.refreshInventoryPhases).toHaveBeenLastCalledWith(false);
  expect(database.refreshSiteFacts).not.toHaveBeenCalled();
  database.refreshInventoryPhases.mockResolvedValue({
    reports: 3,
    changes: [],
    applied: true,
  });
  await send("Bearer " + token, "?apply=1");
  expect(database.refreshInventoryPhases).toHaveBeenLastCalledWith(true);
  expect(database.refreshSiteFacts).toHaveBeenCalled();
});
