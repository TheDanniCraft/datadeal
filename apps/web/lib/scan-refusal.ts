/** The answer for a scan that can't be queued now, or null for other results. */
export function scanRefusal(result: { code: string; retryAfter?: number }) {
  const refuse = (error: string, status: number, retryAfter?: number) =>
    Response.json(
      { code: result.code, error },
      {
        status,
        headers:
          retryAfter === undefined ? {} : { "Retry-After": String(retryAfter) },
      },
    );
  if (result.code === "scan_in_progress")
    return refuse("A scan of this site is already running", 409);
  if (result.code === "domain_cooldown")
    return refuse("This domain was scanned recently", 429, result.retryAfter);
  if (result.code === "daily_limit" || result.code === "hourly_limit") {
    const seconds = result.code === "daily_limit" ? 86_400 : 3_600;
    return refuse(
      "Scan request limit reached",
      429,
      seconds - (Math.floor(Date.now() / 1000) % seconds),
    );
  }
  if (result.code === "queue_full")
    return refuse("Scan queue is full", 429, 60);
  return null;
}
