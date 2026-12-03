import { domain } from "@datadeal/contracts";
import { readSiteFavicon } from "@datadeal/scanner/favicon";
import { bundledSiteFavicon } from "../../../../../../lib/site-favicon";

// Fetched from the site itself on demand, server-side so a visitor's browser
// never contacts the domain (often an ad or tracking host) just to draw its
// icon. Icons are only cached in memory for a day, never stored.
const fetched = new Map<string, { icon?: string; until: number }>();
const pending = new Map<string, Promise<string | undefined>>();
const day = 86_400_000;

async function remoteFavicon(host: string) {
  const cached = fetched.get(host);
  if (cached && cached.until > Date.now()) return cached.icon;
  let request = pending.get(host);
  if (!request) {
    request = readSiteFavicon(host, AbortSignal.timeout(5000))
      .catch(() => undefined)
      .then((icon) => {
        if (fetched.size > 2000) fetched.clear();
        fetched.set(host, {
          icon,
          until: Date.now() + (icon ? day : day / 4),
        });
        pending.delete(host);
        return icon;
      });
    pending.set(host, request);
  }
  return request;
}

const types: Record<string, string> = {
  "data:image/png;base64": "image/png",
  "data:image/webp;base64": "image/webp",
  "data:image/jpeg;base64": "image/jpeg",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const host = domain.safeParse((await params).domain);
  const headers = {
    "Cache-Control": "public, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'",
  };
  if (!host.success) return new Response(null, { status: 404, headers });
  const bundled = bundledSiteFavicon(host.data);
  if (bundled)
    return new Response(null, {
      status: 307,
      headers: { ...headers, Location: bundled },
    });
  // A company's other sites, tried in order when the first has no icon:
  // ?also=datadoghq.com&also=…
  const also = new URL(request.url).searchParams
    .getAll("also")
    .slice(0, 3)
    .flatMap((value) => domain.safeParse(value).data ?? []);
  let icon: string | undefined;
  for (const candidate of [host.data, ...also]) {
    const bundledAlso =
      candidate !== host.data && bundledSiteFavicon(candidate);
    if (bundledAlso)
      return new Response(null, {
        status: 307,
        headers: { ...headers, Location: bundledAlso },
      });
    icon = await remoteFavicon(candidate);
    if (icon) break;
  }
  if (!icon)
    return new Response(null, {
      status: 404,
      headers: { ...headers, "Cache-Control": "public, max-age=21600" },
    });
  const [metadata, encoded] = icon.split(",", 2);
  const type = types[metadata] ?? "image/x-icon";
  return new Response(new Uint8Array(Buffer.from(encoded, "base64")), {
    headers: { ...headers, "Content-Type": type },
  });
}
