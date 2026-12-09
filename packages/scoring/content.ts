import type { ScanReport } from "@datadeal/contracts";

/**
 * Whether a report says anything about the site: a browser visit or a privacy
 * policy was read. Without either, the page only says that nothing could be
 * checked.
 */
export const hasReportContent = (report: Pick<ScanReport, "evidence">) =>
  report.evidence.some(
    ({ observation }) =>
      observation?.type === "policy_section" ||
      observation?.type.startsWith("browser_"),
  );
