import { describe, expect, it } from "vitest";
import { evidence } from "./index";
import { browserScanVisit } from "./browser-scan";
import {
  browserFingerprinting,
  fingerprintingObserved,
} from "./fingerprinting";

const observed = {
  instrumented: true,
  techniques: [
    {
      technique: "canvas",
      firstSeen: "before_choice",
      calls: 4,
      scripts: ["https://cdn.vendor.example/fp.js"],
    },
  ],
  vendors: [
    {
      vendor: "fingerprintjs",
      domain: "fpjs.io",
      firstSeen: "before_choice",
      requests: 2,
    },
  ],
} as const;

describe("fingerprinting evidence", () => {
  it("accepts a visit's fingerprinting on both collectors' visit shape", () => {
    const visit = browserScanVisit.parse({
      scenario: "default",
      visitedUrl: "https://shop.example/",
      network: [],
      observation: {
        type: "browser_consent_counts",
        requests: 10,
        cookies: 0,
        externalDomains: [],
        fingerprinting: observed,
      },
    });
    expect(visit.observation.fingerprinting).toEqual(observed);
    expect(fingerprintingObserved(visit.observation.fingerprinting)).toBe(true);
  });

  it("is stored as its own evidence observation per scenario", () => {
    const item = evidence.parse({
      id: "browser-fingerprinting-rejected",
      kind: "observed_technical",
      excerpt: "Canvas fingerprinting ran.",
      retrievedAt: new Date().toISOString(),
      scanId: crypto.randomUUID(),
      consentScenario: "rejected",
      observation: { type: "browser_fingerprinting", ...observed },
    });
    expect(item.observation?.type).toBe("browser_fingerprinting");
  });

  it("refuses script URLs with a query and unknown techniques", () => {
    expect(
      browserFingerprinting.safeParse({
        ...observed,
        techniques: [
          {
            ...observed.techniques[0],
            scripts: ["https://cdn.vendor.example/fp.js?visitor=123"],
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      browserFingerprinting.safeParse({
        ...observed,
        techniques: [{ ...observed.techniques[0], technique: "mouse" }],
      }).success,
    ).toBe(false);
    expect(
      browserFingerprinting.safeParse({ ...observed, extra: true }).success,
    ).toBe(false);
  });

  it("reads an empty measurement as nothing observed", () => {
    expect(
      fingerprintingObserved({
        instrumented: true,
        techniques: [],
        vendors: [],
      }),
    ).toBe(false);
  });
});
