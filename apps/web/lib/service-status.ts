export const statusPageUrl = "https://status.datadeal.app";

const statusPageId = "f3d131ed-c6ba-433d-9939-04b36a551086";

// OneUptime's public summary: the overall status, each resource and any
// maintenance in progress.
const summaryUrl = `${statusPageUrl}/status-page-api/summary/${statusPageId}`;

type SummaryStatus = { isOperational?: boolean } | null | undefined;

export type ServiceStatusSummary = {
  overallStatus?: SummaryStatus;
  resources?: { currentStatus?: SummaryStatus; isMonitored?: boolean }[];
  ongoingScheduledMaintenance?: unknown[];
};

export type ServiceStatus = {
  tone: "success" | "warning" | "danger" | "accent" | "muted";
  text: string;
};

export const unknownServiceStatus: ServiceStatus = {
  tone: "muted",
  text: "Service status",
};

/** Sums the status page up in one line, as the footer shows it. */
export function serviceStatus(
  summary: ServiceStatusSummary | null | undefined,
): ServiceStatus {
  if (!summary?.overallStatus) return unknownServiceStatus;
  if (summary.ongoingScheduledMaintenance?.length)
    return { tone: "accent", text: "Under maintenance" };
  if (summary.overallStatus.isOperational)
    return { tone: "success", text: "All systems operational" };
  const monitored = (summary.resources ?? []).filter(
    (resource) => resource.isMonitored !== false && resource.currentStatus,
  );
  const allDown =
    monitored.length > 0 &&
    monitored.every((resource) => !resource.currentStatus?.isOperational);
  return allDown
    ? { tone: "danger", text: "Major outage" }
    : { tone: "warning", text: "Partial outage" };
}

/**
 * Reads the status page on the server, at most once a minute, so visitors'
 * browsers make no extra request. A slow or failing status page never holds
 * up the page: the footer then just links to it.
 */
export async function fetchServiceStatus(): Promise<ServiceStatus> {
  try {
    const response = await fetch(summaryUrl, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return unknownServiceStatus;
    return serviceStatus((await response.json()) as ServiceStatusSummary);
  } catch {
    return unknownServiceStatus;
  }
}
