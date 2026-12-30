import { toast } from "@heroui/react";

/** Why a scan request was turned down, with the time to wait if known. */
export async function announceRefusedScan(response: Response) {
  const { code } = await response.json().catch(() => ({}));
  const seconds = Number(response.headers.get("Retry-After"));
  const minutes = Math.ceil(seconds / 60);
  const hours = Math.ceil(seconds / 3600);
  const wait =
    minutes >= 60
      ? `${hours} ${hours === 1 ? "hour" : "hours"}`
      : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  if (code === "paused") {
    toast.warning("Scanning is paused", {
      description: "Nothing was charged. Try again later.",
    });
    return;
  }
  const reason =
    code === "scan_in_progress"
      ? "A scan of this site is already running."
      : code === "domain_cooldown"
        ? "A scan was requested for this site recently."
        : code === "daily_limit"
          ? "You’ve reached your daily scan limit."
          : code === "hourly_limit"
            ? "The hourly scan limit has been reached."
            : code === "queue_full"
              ? "The scan queue is full."
              : code === "origin"
                ? "This page’s address could not be verified. Reopen the report and try again."
                : "The scan service is currently unavailable.";
  toast.warning(reason, {
    description:
      Number.isSafeInteger(seconds) && seconds > 0
        ? `Try again in about ${wait}.`
        : undefined,
  });
}
