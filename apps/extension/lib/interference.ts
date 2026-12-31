/**
 * A request something in the browser stopped, not the site or the network:
 * another extension (Chrome and Edge report its blocks plainly) or the
 * browser's own tracking protection (Firefox names the list). A visit with
 * any of these shows a page with its trackers, or its consent manager,
 * missing, so it is never used.
 */
export function blockedInBrowser(error: string | undefined) {
  if (!error) return;
  if (error === "net::ERR_BLOCKED_BY_CLIENT") return "extension" as const;
  if (
    /^NS_ERROR_(?:TRACKING|FINGERPRINTING|CRYPTOMINING|SOCIALTRACKING|EMAILTRACKING)_URI$/.test(
      error,
    )
  )
    return "browser" as const;
}

/**
 * The server answered, but Chrome discarded the answer because it was not a
 * script (Google Tag Manager's error page for an unknown container, for
 * example). The address was reachable, so nothing filtered it.
 */
export function answered(error: string | undefined) {
  return error === "net::ERR_BLOCKED_BY_ORB";
}

/** What stops the scan window from seeing sites as they are. */
export type Interference = "extension" | "browser" | "filter";
