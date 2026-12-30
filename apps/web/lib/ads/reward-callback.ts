import { verify } from "node:crypto";
import { z } from "zod";

/**
 * Google's server-side verification callback for rewarded ads.
 *
 * Google documents this format for app ads only (AdMob): the query ends with
 * `&signature=…&key_id=…`, and the signature is ECDSA/SHA-256 over everything
 * before it. Whether web ads use the same format is unconfirmed, so anything
 * that differs is rejected and grants nothing.
 * https://developers.google.com/admob/android/ssv
 */
const keyServer = "https://gstatic.com/admob/reward/verifier-keys.json";
const keyList = z.object({
  keys: z.array(z.object({ keyId: z.number(), pem: z.string() })),
});
// Google rotates keys and asks not to keep them longer than 24 hours.
const keyLifetime = 12 * 60 * 60 * 1000;
const retryAfter = 60 * 1000;
let cached: { keys: Map<string, string>; fetchedAt: number } | undefined;
let attemptedAt = -Infinity;

/** Tests only. */
export function forgetRewardKeys() {
  cached = undefined;
  attemptedAt = -Infinity;
}

async function publicKey(keyId: string) {
  const now = Date.now();
  if (cached && now - cached.fetchedAt > keyLifetime) cached = undefined;
  // An unknown key id may be a new key, but must not trigger a fetch each time.
  if (!cached?.keys.has(keyId) && now - attemptedAt >= retryAfter) {
    attemptedAt = now;
    try {
      const response = await fetch(keyServer, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw Error();
      const { keys } = keyList.parse(await response.json());
      cached = {
        keys: new Map(keys.map((key) => [String(key.keyId), key.pem])),
        fetchedAt: now,
      };
    } catch {
      // Keep the keys we have; Google repeats a callback that wasn't accepted.
    }
  }
  return cached?.keys.get(keyId);
}

const signedTail = /^(.+)&signature=([A-Za-z0-9_-]+={0,2})&key_id=(\d{1,20})$/;

/** The signed parameters, or null unless Google's signature covers them. */
export async function verifiedRewardCallback(url: string) {
  const start = url.indexOf("?");
  const query = start < 0 ? "" : url.slice(start + 1);
  const match = query.length <= 4096 ? signedTail.exec(query) : null;
  if (!match) return null;
  const [, signed, signature, keyId] = match;
  const key = await publicKey(keyId);
  if (!key) return null;
  try {
    if (
      !verify(
        "sha256",
        Buffer.from(signed),
        key,
        Buffer.from(signature, "base64url"),
      )
    )
      return null;
  } catch {
    return null;
  }
  const params = new URLSearchParams(signed);
  // A repeated parameter would make the signed content ambiguous.
  if (new Set(params.keys()).size !== [...params.keys()].length) return null;
  return params;
}
