import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { parseCookies } from "better-auth/cookies";
import { APIError } from "better-auth/api";
import { database } from "./database";
import { cancelSubscription } from "./cancel-subscription";
import { magicLink } from "better-auth/plugins";
import { Pool } from "pg";
import { z } from "zod";
import { guestReportHolders, localRewardEnabled } from "./local-reward";
import { appOrigin, siteConfig } from "@datadeal/config";
import {
  mailer,
  mailHtml,
  mailText,
  type MailContent,
} from "@datadeal/database";

function rewardVerificationId(token: string) {
  return "report-unlocks:" + createHash("sha256").update(token).digest("hex");
}

const signInHolders = z.array(
  z.object({
    scanId: z.uuid(),
    holderHash: z.string().regex(/^[a-f0-9]{64}$/),
  }),
);

function configureAuth() {
  const { DATABASE_URL, BETTER_AUTH_SECRET } = process.env;
  if (!DATABASE_URL || !BETTER_AUTH_SECRET) return null;
  const site = siteConfig();
  const origin = new URL(appOrigin());
  if (
    BETTER_AUTH_SECRET.length < 32 ||
    (site.profile === "production" && origin.protocol !== "https:")
  ) {
    throw new Error("Invalid authentication origin or secret");
  }
  const transport = mailer();
  if (!transport) throw new Error("Invalid authentication mail configuration");
  const outbox = transport.transport === "local" ? transport.file : null;
  const send = transport.transport === "usesend" ? transport.send : null;
  async function deliver(email: string, subject: string, content: MailContent) {
    if (outbox) {
      // The local outbox holds only the newest link, for the browser tests.
      await writeFile(outbox, (content.action?.href ?? "") + "\n", {
        encoding: "utf8",
        mode: 0o600,
      });
      return;
    }
    if (!send) throw new Error("Account email delivery unavailable");
    await send({
      to: email,
      subject,
      text: mailText(content),
      html: mailHtml(content),
    });
  }

  const trustedIpHeader = site.trustedClientIpHeader;
  return betterAuth({
    baseURL: origin.origin,
    secret: BETTER_AUTH_SECRET,
    trustedOrigins: [origin.origin],
    database: new Pool({ connectionString: DATABASE_URL, max: 5 }),
    rateLimit: { enabled: true, storage: "database" },
    advanced: {
      ipAddress: { ipAddressHeaders: trustedIpHeader ? [trustedIpHeader] : [] },
    },
    databaseHooks: {
      session: {
        create: {
          async after(session, ctx) {
            if (
              !localRewardEnabled() ||
              !database ||
              ctx?.path !== "/magic-link/verify"
            )
              return;
            const token = ctx.query?.token;
            if (typeof token !== "string") return;
            // Use the grants presented when this email was requested, even when
            // the user opens the link in another browser with different cookies.
            const handoff =
              await ctx.context.internalAdapter.consumeVerificationValue(
                rewardVerificationId(token),
              );
            if (!handoff) return;
            for (const { scanId, holderHash } of signInHolders.parse(
              JSON.parse(handoff.value),
            )) {
              await database.claimGuestScanReward(
                scanId,
                holderHash,
                session.userId,
              );
            }
          },
        },
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        deleteTokenExpiresIn: 600,
        async beforeDelete(user) {
          try {
            if (!database) throw new Error("Account storage unavailable");
            await database.prepareBillingClosure(user.id, cancelSubscription);
          } catch {
            throw new APIError("SERVICE_UNAVAILABLE", {
              code: "BILLING_CLOSURE_PENDING",
              message:
                "Your account is still open. Request a new deletion link to retry subscription verification.",
            });
          }
        },
        async sendDeleteAccountVerification({ user, token }) {
          const confirmation = new URL("/account/delete", origin);
          confirmation.searchParams.set("token", token);
          await deliver(user.email, "Confirm DataDeal account deletion", {
            preview: "Confirm that you want to delete your DataDeal account.",
            heading: "Delete your DataDeal account?",
            paragraphs: [
              "Confirming ends your DataDeal Pro subscriptions and permanently removes your account, your library and your points. This can't be undone.",
              "Open the link while signed in. It expires in 10 minutes.",
            ],
            action: { label: "Confirm deletion", href: confirmation.href },
            footer:
              "You get this email because someone asked to delete the DataDeal account for this address. If that wasn't you, ignore it: nothing happens without the link.",
          });
        },
      },
    },
    plugins: [
      magicLink({
        expiresIn: 600,
        storeToken: "hashed",
        async sendMagicLink({ email, url, token }, ctx) {
          if (localRewardEnabled() && ctx) {
            const jar = parseCookies(ctx.headers?.get("cookie") ?? "");
            const holders = guestReportHolders(
              Array.from(jar, ([name, value]) => ({ name, value })),
            );
            if (holders.length) {
              await ctx.context.internalAdapter.createVerificationValue({
                identifier: rewardVerificationId(token),
                value: JSON.stringify(holders),
                expiresAt: new Date(Date.now() + 600_000),
              });
            }
          }
          await deliver(email, "Sign in to DataDeal", {
            preview: "Your sign-in link. It expires in 10 minutes.",
            heading: "Sign in to DataDeal",
            paragraphs: [
              "Press the button to sign in. The link works once and expires in 10 minutes.",
            ],
            action: { label: "Sign in", href: url },
            footer:
              "You get this email because someone entered this address on datadeal.app. If that wasn't you, ignore it: no account is created or changed without the link.",
          });
        },
      }),
    ],
  });
}
export const auth = configureAuth();
