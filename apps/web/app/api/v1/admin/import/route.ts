import { z } from "zod";
import { database } from "../../../../../lib/reports";
import { adminTokenValid } from "../../../../../lib/admin-token";

/**
 * Publishes reports scanned by a trusted local worker, for example while
 * production scanning is paused. Off unless DATADEAL_IMPORT_TOKEN is set
 * (32+ characters); callers send it as a bearer token.
 */
const body = z.object({
  report: z.unknown(),
  /** Vendor → company names the local AI grouped, for the insights. */
  companies: z
    .array(
      z.object({
        vendor: z.string().min(1).max(200),
        company: z.string().min(1).max(100),
      }),
    )
    .max(500)
    .optional(),
});

export async function POST(request: Request) {
  const allowed = adminTokenValid(request);
  if (allowed === null || !database)
    return Response.json({ error: "Not found" }, { status: 404 });
  if (!allowed)
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid body" }, { status: 400 });
  const { report, companies } = parsed.data;
  const result = await database.importScan(report);
  if (result.code !== "imported")
    return Response.json(
      { error: "Report rejected", code: result.code },
      { status: 422 },
    );
  if (companies?.length)
    await database.setVendorCompanies(
      new Map(companies.map((row) => [row.vendor, row.company])),
      "import",
    );
  await database.refreshSiteFacts().catch(() => undefined);
  return Response.json({ id: result.id }, { status: 201 });
}
