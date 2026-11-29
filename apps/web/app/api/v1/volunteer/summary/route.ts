import { headers } from "next/headers";
import { database } from "../../../../../lib/reports";
import { auth } from "../../../../../lib/auth";

/** This person's work-mode totals. */
export async function GET() {
  if (!database || !auth)
    return Response.json({ code: "unavailable" }, { status: 503 });
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ code: "sign_in" }, { status: 401 });
  const [summary, history] = await Promise.all([
    database.volunteerSummary(session.user.id),
    database.volunteerHistory(session.user.id),
  ]);
  return Response.json(
    { ...summary, history },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
