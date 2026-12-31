import { describe, expect, it } from "vitest";
import { answered, blockedInBrowser } from "./interference";

describe("blockedInBrowser", () => {
  it("names an extension's block in Chrome and Edge", () => {
    expect(blockedInBrowser("net::ERR_BLOCKED_BY_CLIENT")).toBe("extension");
  });

  it("names Firefox's tracking protection", () => {
    expect(blockedInBrowser("NS_ERROR_TRACKING_URI")).toBe("browser");
    expect(blockedInBrowser("NS_ERROR_FINGERPRINTING_URI")).toBe("browser");
    expect(blockedInBrowser("NS_ERROR_SOCIALTRACKING_URI")).toBe("browser");
  });

  it("leaves ordinary failures and aborts to the site and the network", () => {
    expect(blockedInBrowser("net::ERR_ABORTED")).toBeUndefined();
    expect(blockedInBrowser("net::ERR_NAME_NOT_RESOLVED")).toBeUndefined();
    expect(blockedInBrowser("NS_BINDING_ABORTED")).toBeUndefined();
    expect(blockedInBrowser("NS_ERROR_ABORT")).toBeUndefined();
    expect(blockedInBrowser(undefined)).toBeUndefined();
  });
});

it("counts a discarded answer as reachable, and a failed connection not", () => {
  expect(answered("net::ERR_BLOCKED_BY_ORB")).toBe(true);
  expect(answered("net::ERR_NAME_NOT_RESOLVED")).toBe(false);
  expect(answered("net::ERR_BLOCKED_BY_CLIENT")).toBe(false);
  expect(answered(undefined)).toBe(false);
});
