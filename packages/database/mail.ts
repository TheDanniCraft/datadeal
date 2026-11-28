import { resolve } from "node:path";
import { appOrigin, siteConfig, type SiteConfig } from "@datadeal/config";

export type OutgoingMail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type Mailer =
  | { origin: string; transport: "local"; file: string }
  | {
      origin: string;
      transport: "usesend";
      send: (mail: OutgoingMail) => Promise<void>;
    };

const loopback = ["localhost", "127.0.0.1", "[::1]"];

/**
 * The account mail transport chosen by the site config: useSend (through
 * Amazon SES) in production, a local outbox file in development. Null when
 * the transport cannot run, for example without USESEND_API_KEY.
 */
export function mailer(
  env: Record<string, string | undefined> = process.env,
  site: SiteConfig = siteConfig(),
  origin: string = appOrigin(),
): Mailer | null {
  if (!URL.canParse(origin) || new URL(origin).origin !== origin) return null;
  const url = new URL(origin);
  if (site.mail.transport === "local") {
    // The outbox only ever serves development on this computer.
    if (site.profile === "production" || !loopback.includes(url.hostname))
      return null;
    return {
      origin,
      transport: "local",
      file: resolve(
        env.DATADEAL_LOCAL_MAIL_FILE?.trim() || site.mail.localOutbox,
      ),
    };
  }
  const key = env.USESEND_API_KEY?.trim();
  if (!key || (site.profile === "production" && url.protocol !== "https:"))
    return null;
  const { usesendEndpoint, from } = site.mail;
  return {
    origin,
    transport: "usesend",
    async send(mail) {
      const response = await fetch(usesendEndpoint, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: mail.to,
          from,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      await response.body?.cancel().catch(() => {});
      if (!response.ok) throw new Error("Email delivery failed");
    },
  };
}

export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
