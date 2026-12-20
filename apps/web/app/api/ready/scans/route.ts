import { database } from "../../../../lib/reports";

export const dynamic = "force-dynamic";

/**
 * Whether scans run: a worker that can scan checked in within the last three
 * minutes. The status page watches this, so a stopped worker or a missing AI
 * key shows there even while the website itself is up.
 */
export async function GET() {
  let scanning = false;
  if (database) {
    try {
      scanning = await database.scanningAvailable();
    } catch {
      scanning = false;
    }
  }
  return Response.json(
    { scanning },
    { status: scanning ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
