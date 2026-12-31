/** Block pages and script challenges that stand in for the real homepage. */
export function isBlockPage(html: string) {
  return (
    // A proof-of-work form that solves itself and resubmits (e.g. Reddit).
    (/<form\b/i.test(html) &&
      /name=["']?solution["']?|namedItem\(["']solution["']\)/i.test(html) &&
      /requestSubmit\(\)|\.submit\(\)/.test(html)) ||
    /You(?:'|’)ve been blocked by network security/i.test(html)
  );
}

/** The visit was sent to a CAPTCHA page (skyscanner.de/sttc/px/captcha-v2/). */
export function isCaptchaAddress(url: string) {
  return /\/captcha(?:-[^/]*)?\//i.test(URL.parse(url)?.pathname ?? "");
}

/** A CAPTCHA widget embedded in a real page is not a blocked visit. */
export function isAccessInterstitial(
  title: string,
  mitigation: string | string[] | undefined,
  challengePage: boolean,
) {
  const heading = title.trim();
  return (
    mitigation === "challenge" ||
    /^(?:403\s*[-:|]?\s*Forbidden|429\s*[-:|]?\s*Too Many Requests)$/i.test(
      heading,
    ) ||
    (challengePage &&
      /^(?:Just a moment[. …]*|Access denied|Verify (?:that )?you are human|Security verification)$/i.test(
        heading,
      ))
  );
}
