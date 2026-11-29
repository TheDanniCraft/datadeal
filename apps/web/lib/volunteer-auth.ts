import { createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { siteConfig } from "@datadeal/config";
import { auth } from "./auth";
import { database } from "./reports";
import { sameOrigin } from "./same-origin";

const hash = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");

/** A new work-mode device token: `dw_<device id>.<secret>`. */
export function createDeviceSecret() {
  const secret = randomBytes(32).toString("base64url");
  return { secret, hash: hash(secret) };
}

export function deviceToken(id: string, secret: string) {
  return `dw_${id}.${secret}`;
}

/** The first 48 bits of an IPv6 address, in full form. */
function ipv6Prefix(ip: string) {
  const [head, tail = ""] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::")
    ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right]
    : left;
  return groups
    .slice(0, 3)
    .map((group) => group.padStart(4, "0"))
    .join(":");
}

/**
 * The caller's network, as a keyed hash of its /24 (IPv4) or /48 (IPv6)
 * range, never the address itself. Null without a trusted proxy header (local
 * development) or a key.
 */
export function networkHash(request: Request) {
  const header = siteConfig().trustedClientIpHeader;
  const secret = process.env.DATADEAL_SCAN_LIMIT_SECRET;
  if (!header || !secret || secret.length < 32) return null;
  const ip = request.headers.get(header)?.trim() ?? "";
  const version = isIP(ip);
  if (!version) return null;
  const range =
    version === 4 ? ip.split(".").slice(0, 3).join(".") : ipv6Prefix(ip);
  return createHmac("sha256", secret)
    .update("volunteer-network|" + range)
    .digest("hex");
}

/**
 * Who is asking for or returning a work-mode job: the extension's background
 * script with its device token, or a signed-in DataDeal page.
 */
export async function volunteerCaller(
  request: Request,
): Promise<
  | { userId: string; deviceId?: string; networkHash: string | null }
  | { error: "origin" | "unavailable" | "sign_in"; status: number }
> {
  if (!database) return { error: "unavailable", status: 503 };
  const bearer = /^Bearer dw_([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/i.exec(
    request.headers.get("authorization") ?? "",
  );
  if (bearer) {
    const device = await database.volunteerDevice(bearer[1], hash(bearer[2]));
    return device
      ? { ...device, networkHash: networkHash(request) }
      : { error: "sign_in", status: 401 };
  }
  if (!sameOrigin(request)) return { error: "origin", status: 403 };
  if (!auth) return { error: "unavailable", status: 503 };
  const session = await auth.api.getSession({ headers: await headers() });
  return session
    ? { userId: session.user.id, networkHash: networkHash(request) }
    : { error: "sign_in", status: 401 };
}
