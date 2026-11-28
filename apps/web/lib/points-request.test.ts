import { afterEach, expect, it, vi } from "vitest";
import {
  changeSiteConfig,
  resetSiteConfig,
} from "@datadeal/config/test-support";
vi.mock("./auth", () => ({ auth: null }));
vi.mock("./reports", () => ({ database: null }));
import { pointsRequest } from "./point-offer";

afterEach(() => {
  resetSiteConfig();
  vi.unstubAllEnvs();
});

const call = (origin?: string) =>
  pointsRequest(
    new Request("https://datadeal.app/api/v1/rewards/boost", {
      method: "POST",
      headers: origin ? { origin } : {},
    }),
  );

it("allows point spending from the configured origin once points are on", () => {
  vi.stubEnv("NODE_ENV", "production");
  changeSiteConfig("production", (config) => {
    config.points.enabled = false;
  });
  expect(call("https://datadeal.app")).toBe(404);
  resetSiteConfig();
  expect(call("https://datadeal.app")).toBe(0);
  expect(call("https://elsewhere.example")).toBe(403);
  expect(call()).toBe(403);
  // Production never takes its origin from the environment.
  vi.stubEnv("APP_ORIGIN", "https://elsewhere.example");
  expect(call("https://elsewhere.example")).toBe(403);
  expect(call("https://datadeal.app")).toBe(0);
});
