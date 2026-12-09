import type { ScanReport } from "@datadeal/contracts";
import { expect, test } from "vitest";
import { hasReportContent } from "./content";

const report = (...types: (string | undefined)[]) =>
  ({
    evidence: types.map((type) => ({ observation: type && { type } })),
  }) as unknown as Pick<ScanReport, "evidence">;

test("a blocked scan with only server facts has no content", () => {
  expect(
    hasReportContent(
      report(undefined, "hosting", "dns_cname", "response_cookie_attributes"),
    ),
  ).toBe(false);
});

test("a policy or a browser visit is content", () => {
  expect(hasReportContent(report("hosting", "policy_section"))).toBe(true);
  expect(hasReportContent(report("browser_content_page"))).toBe(true);
});
