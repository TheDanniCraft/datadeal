import { database } from "../../../../../lib/reports";
import { adminTokenValid } from "../../../../../lib/admin-token";

/**
 * Rebuilds the before/after-choice phases of stored scoring v2 inventories
 * from each report's own evidence and recalculates the stored scores. No AI
 * runs. A dry run unless called with ?apply=1. Needs the admin token.
 */
export async function POST(request: Request) {
  const allowed = adminTokenValid(request);
  if (allowed === null || !database)
    return Response.json({ error: "Not found" }, { status: 404 });
  if (!allowed)
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const apply = new URL(request.url).searchParams.get("apply") === "1";
  const result = await database.refreshInventoryPhases(apply);
  if (result.applied) await database.refreshSiteFacts().catch(() => undefined);
  return Response.json(result);
}
