import { afterEach, expect, test, vi } from "vitest";
import {
  changeSiteConfig,
  resetSiteConfig,
} from "@datadeal/config/test-support";
import { publicPageCategory, umamiConfig, umamiRewrites } from "./umami";

afterEach(() => {
  resetSiteConfig();
  vi.unstubAllEnvs();
});

test("Umami runs first-party with the profile's website ID", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(umamiConfig()).toEqual({
    scriptPath: "/insights/script.js",
    websiteId: "eeb2ddca-3ee8-4c41-aac9-db53f26b57da",
  });
  expect(umamiRewrites()).toEqual([
    {
      source: "/insights/script.js",
      destination: "https://umami.cloud.thedannicraft.de/script.js",
    },
    {
      source: "/insights/api/send",
      destination: "https://umami.cloud.thedannicraft.de/api/send",
    },
  ]);
  vi.stubEnv("NODE_ENV", "development");
  expect(umamiConfig()?.websiteId).toBe("8f552bfd-2bb7-4c53-93a0-ff339c45d74c");
});

test("Umami requires an HTTPS origin and a valid website ID", () => {
  for (const origin of [
    "",
    "http://analytics.example",
    "https://user@analytics.example",
    "https://analytics.example/prefix",
    "https://analytics.example/?key=secret",
    "https://analytics.example/#private",
  ]) {
    changeSiteConfig("development", (config) => {
      config.umami = {
        origin,
        websiteId: "771f3e63-35df-4fa1-8724-b4809dab2d0f",
      };
    });
    expect(umamiConfig()).toBeUndefined();
    expect(umamiRewrites()).toEqual([]);
  }
  changeSiteConfig("development", (config) => {
    config.umami = { origin: "https://analytics.example", websiteId: "" };
  });
  expect(umamiConfig()).toBeUndefined();
  changeSiteConfig("development", (config) => {
    config.umami = null;
  });
  expect(umamiConfig()).toBeUndefined();
});

test("only known public page categories are eligible", () => {
  expect(publicPageCategory("/report/private-lookup.example")).toBe("/report");
  expect(publicPageCategory("/methodology")).toBe("/methodology");
  expect(publicPageCategory("/about")).toBe("/about");
  expect(publicPageCategory("/articles/news-sites-before-you-accept")).toBe(
    "/articles/news-sites-before-you-accept",
  );
  for (const path of [
    "/account",
    "/account/billing/return/secret",
    "/api/auth/magic-link",
    "/rewards/secret",
    "/unrecognized",
    "/report/foo/evidence/private",
  ]) {
    expect(publicPageCategory(path)).toBeUndefined();
  }
});
