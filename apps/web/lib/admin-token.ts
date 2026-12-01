import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * Admin maintenance calls (report import, rescoring) carry
 * DATADEAL_IMPORT_TOKEN (32+ characters) as a bearer token. Null when no
 * token is configured, so the endpoints don't exist at all.
 */
export function adminTokenValid(request: Request) {
  const token = process.env.DATADEAL_IMPORT_TOKEN?.trim();
  if (!token || token.length < 32) return null;
  const sent = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "");
  return Boolean(sent && timingSafeEqual(digest(sent[1]), digest(token)));
}
