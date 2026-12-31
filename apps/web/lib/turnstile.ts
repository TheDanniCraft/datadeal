import { appOrigin, siteConfig, type SiteConfig } from "@datadeal/config";

/** What the widget is for; a check solved elsewhere doesn't count here. */
export const turnstileAction = "newsletter";

/** Cloudflare's published test key: every check passes. */
const testSecret = "1x0000000000000000000000000000000AA";

export function turnstileSecret(
  env: Record<string, string | undefined>,
  site: SiteConfig = siteConfig(),
) {
  return site.mail.transport === "local"
    ? testSecret
    : env.TURNSTILE_SECRET_KEY?.trim() || null;
}

/** Asks Cloudflare whether a token is from a visitor who passed on our page. */
export async function passedTurnstile(
  token: string,
  ip: string | null,
  env: Record<string, string | undefined> = process.env,
  site: SiteConfig = siteConfig(),
) {
  const secret = turnstileSecret(env, site);
  if (!secret) return false;
  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret,
          response: token,
          ...(ip && { remoteip: ip }),
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    const result = (await response.json()) as {
      success?: unknown;
      action?: unknown;
      hostname?: unknown;
    };
    if (result.success !== true) return false;
    // Answers to the test key name neither our page nor the action.
    return (
      secret === testSecret ||
      (result.action === turnstileAction &&
        result.hostname === new URL(appOrigin()).hostname)
    );
  } catch {
    return false;
  }
}
