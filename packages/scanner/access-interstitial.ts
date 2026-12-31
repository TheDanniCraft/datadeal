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

const refusalText =
  /access denied|you don(?:'|’)t have permission to access|incapsula incident|just a moment|nur einen moment|attention required!|you have been blocked|zugriff blockiert|anfrage wurde blockiert|keinen zugriff auf unsere seite|client challenge|human or a bot|mensch oder ein roboter|ob sie ein mensch sind|verify (?:that )?you are human|automatisierten zugriff/i;

/**
 * A short page that turns this browser away: an error, a bot check or a
 * CAPTCHA. Its text decides, so a page about blocking or one with a CAPTCHA
 * in a form is not mistaken for it.
 */
export function isRefusalPage(html: string) {
  if (isBlockPage(html)) return true;
  const title = /<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? "";
  if (
    /(?:^|\W)(?:403|429)(?:\W|$)/.test(title) &&
    /error|fehler|forbidden|denied|verweigert|too many/i.test(title)
  )
    return true;
  const text = html
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (
    (text.length < 200 && /captcha-delivery\.com/i.test(html)) ||
    (text.length < 5000 && refusalText.test(text))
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
