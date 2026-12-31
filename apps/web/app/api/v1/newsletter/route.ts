import { z } from "zod";
import { siteConfig } from "@datadeal/config";
import { newsletterOpen, subscribe } from "../../../../lib/newsletter";
import { scanClientKey } from "../../../../lib/scan-limit";
import { passedTurnstile } from "../../../../lib/turnstile";
import { sameOrigin } from "../../../../lib/same-origin";

const body = z.strictObject({
  email: z.email().max(254),
  /** A field people don't see. Programs that fill in everything do. */
  website: z.string().max(500),
  /** Proof of a passed Turnstile check. */
  token: z.string().min(1).max(2048),
});

/** Sign-ups per hour, over everybody: each one sends a mail. */
const perHour = 40;
/** Sign-ups per hour from one connection, known only by a hash. */
const perClient = 4;
let hour = 0;
let requests = 0;
const clients = new Map<string, number>();
/** Addresses that got a confirmation lately, so nobody is flooded with them. */
const recent = new Map<string, number>();
const pause = 60 * 60_000;

/** Signs an address up for new articles. The answer never tells whether it was on the list. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  if (!newsletterOpen()) return new Response(null, { status: 404 });
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const done = new Response(null, { status: 204 });
  if (input.data.website) return done;
  const now = Date.now();
  for (const [address, until] of recent)
    if (until <= now) recent.delete(address);
  const email = input.data.email.toLowerCase();
  if (recent.has(email)) return done;
  const current = Math.floor(now / pause);
  if (current !== hour) {
    [hour, requests] = [current, 0];
    clients.clear();
  }
  const client = scanClientKey(request);
  const mine = client ? (clients.get(client) ?? 0) : 0;
  if (requests >= perHour || mine >= perClient)
    return new Response(null, { status: 429 });
  const header = siteConfig().trustedClientIpHeader;
  if (
    !(await passedTurnstile(
      input.data.token,
      header && request.headers.get(header),
    ))
  )
    return new Response(null, { status: 422 });
  requests++;
  if (client) clients.set(client, mine + 1);
  recent.set(email, now + pause);
  try {
    await subscribe(email);
  } catch {
    recent.delete(email);
    return new Response(null, { status: 502 });
  }
  return done;
}
