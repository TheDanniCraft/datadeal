import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { iconDataUrl, readSiteLogo } from "@datadeal/scanner/favicon";
import { drawableIcon } from "./icon-png";
import { bundledSiteFavicon } from "./site-favicon";

// Like the favicon route: kept in memory for a day, never stored.
const logos = new Map<
  string,
  { logo: Promise<string | undefined>; until: number }
>();
const day = 86_400_000;

async function bundledLogo(path: string) {
  // The server runs in apps/web, tests from the repository root.
  const file = [
    join(process.cwd(), "public", path),
    join(process.cwd(), "apps/web/public", path),
  ].find((candidate) => existsSync(candidate));
  return file ? iconDataUrl(await readFile(file)) : undefined;
}

/** A site's logo as a data URL the share pictures can draw. */
export function siteLogo(host: string) {
  const cached = logos.get(host);
  if (cached && cached.until > Date.now()) return cached.logo;
  const bundled = bundledSiteFavicon(host);
  const logo = (async () => {
    const icon =
      (await readSiteLogo(host, AbortSignal.timeout(4000)).catch(
        () => undefined,
      )) ??
      (bundled && (await bundledLogo(bundled)));
    return icon && drawableIcon(icon);
  })().catch(() => undefined);
  if (logos.size > 500) logos.clear();
  const entry = { logo, until: Date.now() + day };
  logos.set(host, entry);
  // Ask again sooner after a miss: the site may just have been slow.
  void logo.then((found) => {
    if (!found) entry.until = Date.now() + day / 24;
  });
  return logo;
}
