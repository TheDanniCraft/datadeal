import { createHash, randomBytes } from "node:crypto";
import { siteConfig } from "@datadeal/config";
import { defaultReportPointCost } from "@datadeal/contracts/paper-plane";
import { pointsEnabled } from "./local-reward";

export const developerApiPreview = siteConfig().developerApiPreview;

/**
 * Developer API prices in points; null while points are off. A full report
 * costs the same as unlocking it on the site. A live request runs a fresh scan,
 * or, when the site was scanned within the hour, returns that scan for less.
 */
const priced = (points: number) => (pointsEnabled() ? points : null);
export const developerBasicReportCost = priced(10);
export const developerFullReportCost = priced(defaultReportPointCost);
export const developerLiveScanCost = priced(250);
export const developerLiveCachedCost = priced(50);
/** How recent a scan must be for a live request to reuse it. */
export const developerLiveCacheSeconds = 3600;

export function hashDeveloperToken(secret: string) {
  return createHash("sha256").update(secret).digest("hex");
}

export function createDeveloperTokenSecret() {
  const secret = randomBytes(32).toString("base64url");
  return { secret, hash: hashDeveloperToken(secret) };
}

export function readDeveloperToken(authorization: string | null) {
  const match = /^Bearer dd_([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/i.exec(
    authorization ?? "",
  );
  return match ? { id: match[1], hash: hashDeveloperToken(match[2]) } : null;
}
