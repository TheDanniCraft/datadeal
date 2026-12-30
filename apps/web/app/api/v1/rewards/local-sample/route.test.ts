import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import {
  createRewardHolder,
  rewardHolder,
} from "../../../../../lib/local-reward";
import { POST } from "./route";
import {
  changeSiteConfig,
  resetSiteConfig,
} from "@datadeal/config/test-support";

const lookup = vi.hoisted(() => vi.fn(async () => false));
vi.mock("../../../../../lib/reports", () => ({
  database: { reservedReportOffer: lookup, archivedReports: async () => [] },
}));
vi.mock("../../../../../lib/auth", () => ({ auth: null }));
afterEach(() => {
  resetSiteConfig();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it("requires enabled sample inventory for new completions and preserves an existing guest holder when inventory closes", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("DATABASE_URL", "postgres://localhost/example");
  vi.stubEnv("BETTER_AUTH_SECRET", "s".repeat(40));
  const completionId = randomUUID(),
    scanId = randomUUID();
  const value = createRewardHolder(completionId);
  const holder = rewardHolder(scanId, value);
  expect(holder).toBeTruthy();
  const origin = "http://localhost:3000";
  const submit = () =>
    POST(
      new Request(origin + "/api/v1/rewards/local-sample", {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ host: "example.com", completionId, scanId }),
      }),
    );
  changeSiteConfig("development", (config) => {
    config.points.localSampleAds = false;
  });
  expect((await submit()).status).toBe(404);
  expect(lookup).not.toHaveBeenCalled();
  expect(rewardHolder(scanId, value)).toEqual(holder);
  resetSiteConfig();
  await submit();
  expect(lookup).toHaveBeenCalledExactlyOnceWith(completionId);
  vi.clearAllMocks();
  vi.stubEnv("NODE_ENV", "production");
  expect((await submit()).status).toBe(404);
  expect(lookup).not.toHaveBeenCalled();
  // Without a live ad unit, production doesn't read reward cookies at all.
  changeSiteConfig("production", (config) => {
    config.points.rewardedAds.unit = null;
  });
  expect(rewardHolder(scanId, value)).toBeNull();
});
