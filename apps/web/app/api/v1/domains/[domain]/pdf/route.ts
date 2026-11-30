import { appOrigin } from "@datadeal/config";
import { scanReport, siteDomain } from "@datadeal/contracts";
import { z } from "zod";
import { auth } from "../../../../../../lib/auth";
import { database } from "../../../../../../lib/reports";
import { reportPdfData } from "../../../../../../lib/report-pdf";
import { renderReportPdf } from "../../../../../../lib/report-pdf-document";

export const runtime = "nodejs";

/** The full report of one completed scan as a printable PDF, for Pro. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  const session = await auth?.api.getSession({ headers: request.headers });
  if (!session)
    return Response.json(
      { error: "Sign in to download a report" },
      { status: 401, headers },
    );
  if (!database || !(await database.hasPro(session.user.id)))
    return Response.json(
      { error: "PDF reports require DataDeal Pro" },
      { status: 403, headers },
    );

  const host = siteDomain.safeParse((await params).domain);
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("scan"));
  if (!host.success || !id.success)
    return Response.json(
      { error: "Invalid report reference" },
      { status: 400, headers },
    );

  const [snapshot] = await database.archivedReports(host.data, id.data, false);
  const parsed = scanReport.safeParse(snapshot?.report);
  if (
    !parsed.success ||
    parsed.data.id !== id.data ||
    parsed.data.domain !== host.data ||
    parsed.data.demo
  )
    return Response.json(
      { error: "Report not found" },
      { status: 404, headers },
    );

  const reportUrl = `${appOrigin()}/report/${host.data}?scan=${id.data}`;
  const pdf = await renderReportPdf(reportPdfData(parsed.data), reportUrl);
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="datadeal-${host.data}-${parsed.data.completedAt.slice(0, 10)}.pdf"`,
    },
  });
}
