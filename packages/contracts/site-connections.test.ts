import { expect, it } from "vitest";
import { hostingPlatform, siteConnections, type ScanReport } from "./index";

const id = "6f1d2c3b-4a59-4e6f-8a7b-9c0d1e2f3a4b";

const visit = (
  scenario: "default" | "rejected" | "accepted",
  externalDomains: string[],
) => ({
  id: "browser-consent-" + scenario,
  scanId: id,
  kind: "observed_technical",
  consentScenario: scenario,
  url: "https://studio.de/",
  excerpt: "A visit.",
  observation: {
    type: "browser_consent_counts",
    externalDomains,
    finalPageKnown: true,
  },
});

const report = {
  id,
  domain: "studio.de",
  consentCoverage: {
    default: "measured",
    accepted: "measured",
    rejected: "untested",
  },
  evidence: [
    visit("default", ["www.googletagmanager.com", "cdn.studio.de"]),
    visit("accepted", ["googletagmanager.com", "ads.net"]),
    // Not measured: ignored, like the report graph does.
    visit("rejected", ["unmeasured.com"]),
    {
      id: "policy-booking",
      scanId: id,
      kind: "declared_first_party",
      url: "https://studio.de/privacy",
      excerpt: "Morgen provides the booking widget.",
      observation: {
        type: "policy_section",
        topic: "sharing",
        heading: "Booking",
        providerHosts: ["www.morgen.so", "analytics.studio.de"],
      },
    },
  ],
} as unknown as ScanReport;

it("lists outside sites by registrable domain with their evidence", () => {
  const connections = siteConnections(report);
  expect(connections.map((item) => item.domain)).toEqual([
    "ads.net",
    "googletagmanager.com",
    "morgen.so",
  ]);
  expect(connections[1]).toMatchObject({
    observed: true,
    declared: false,
    observedEvidenceIds: [
      "browser-consent-default",
      "browser-consent-accepted",
    ],
  });
  expect(connections[2]).toMatchObject({
    observed: false,
    declared: true,
    declaredEvidenceIds: ["policy-booking"],
  });
});

it("names the hosting platform of a customer's name on it", () => {
  expect(hostingPlatform("d3e54v103j8qbb.cloudfront.net")).toBe(
    "cloudfront.net",
  );
  expect(hostingPlatform("widgixeu-beacon.s3.amazonaws.com")).toBe(
    "amazonaws.com",
  );
  expect(hostingPlatform("doubleclick.net")).toBeNull();
});
