import { expect, it } from "vitest";
import type { Evidence, ScanReport } from "@datadeal/contracts";
import { fingerprintingHeadline, fingerprintingVisits } from "./fingerprinting";
import { publicReportEvidence } from "./public-report-evidence";

const id = "7211ca23-5c3b-424c-9b26-14021ab1b81c";
const visit = (
  scenario: "default" | "rejected" | "accepted",
  techniques: Extract<
    NonNullable<Evidence["observation"]>,
    { type: "browser_fingerprinting" }
  >["techniques"],
): Evidence => ({
  id: `browser-fingerprinting-${scenario}`,
  kind: "observed_technical",
  scanId: id,
  retrievedAt: "2026-11-25T11:00:00.000Z",
  consentScenario: scenario,
  url: "https://shop.example/",
  excerpt: "Internal wording",
  observation: {
    type: "browser_fingerprinting",
    instrumented: true,
    techniques,
    vendors: [],
  },
});
const canvas = {
  technique: "canvas" as const,
  firstSeen: "before_choice" as const,
  calls: 3,
  scripts: ["https://cdn.vendor.example/fp.js"],
};
const report = {
  id,
  evidence: [
    visit("accepted", [{ ...canvas, firstSeen: "after_choice" }]),
    visit("default", [canvas]),
    visit("rejected", []),
  ],
} as unknown as ScanReport;

it("lists measured visits in scenario order and headlines the earliest", () => {
  const visits = fingerprintingVisits(report.evidence, id);
  expect(visits.map((row) => row.scenario)).toEqual([
    "default",
    "rejected",
    "accepted",
  ]);
  expect(fingerprintingHeadline(visits)).toBe(
    "Fingerprinting ran before you made a cookie choice",
  );
  expect(fingerprintingHeadline(visits.slice(1))).toBe(
    "Fingerprinting ran after you accepted cookies",
  );
  expect(fingerprintingHeadline([visits[1]!])).toBeUndefined();
  expect(fingerprintingVisits(report.evidence, "another-scan")).toEqual([]);
});

it("keeps fingerprinting evidence in the public report", () => {
  const evidence = publicReportEvidence(report, []);
  expect(evidence.map((row) => row.id).sort()).toEqual([
    "browser-fingerprinting-accepted",
    "browser-fingerprinting-default",
    "browser-fingerprinting-rejected",
  ]);
  expect(evidence.find((row) => row.consentScenario === "default")).toEqual(
    expect.objectContaining({
      observation: {
        type: "browser_fingerprinting",
        instrumented: true,
        techniques: [canvas],
        vendors: [],
      },
    }),
  );
});

it("explains every technique with a reputable https source", async () => {
  const { fingerprintTechnique } = await import("@datadeal/contracts");
  const { fingerprintTechniqueGuide } = await import("./fingerprinting");
  for (const technique of fingerprintTechnique.options) {
    const guide = fingerprintTechniqueGuide[technique];
    expect(guide.explanation.length).toBeGreaterThan(60);
    expect(guide.source.href).toMatch(
      /^https:\/\/(developer\.mozilla\.org|en\.wikipedia\.org)\//,
    );
  }
});
