import { domain, siteConnections, siteDomain } from "@datadeal/contracts";
import { auth } from "../../../../../../lib/auth";
import { database, lookup } from "../../../../../../lib/reports";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  const session = await auth?.api.getSession({ headers: request.headers });
  if (!session)
    return Response.json(
      { error: "Sign in to expand the graph" },
      { status: 401, headers },
    );
  if (!database || !(await database.hasPro(session.user.id)))
    return Response.json(
      { error: "Connections require DataDeal Pro" },
      { status: 403, headers },
    );

  const parsed = siteDomain.safeParse((await params).domain);
  if (!parsed.success)
    return Response.json({ error: "Invalid domain" }, { status: 400, headers });
  const [exact, references] = await Promise.all([
    lookup(parsed.data),
    database.observedProviderReferences(parsed.data),
  ]);
  const candidate =
    exact.report ??
    (parsed.data.startsWith("www.")
      ? (await lookup(parsed.data.slice(4))).report
      : undefined);
  const report = candidate?.demo ? undefined : candidate;
  if (!report && !references.length)
    return Response.json(
      { error: "No published scan for this provider yet." },
      { status: 404, headers },
    );

  // The same outside connections the report graph and insights show.
  const destinations = new Map(
    (report ? siteConnections(report) : []).map((connection) => [
      connection.domain,
      {
        ...(connection.declaredEvidenceIds[0] && {
          declaredEvidenceId: connection.declaredEvidenceIds[0],
        }),
        ...(connection.observedEvidenceIds[0] && {
          observedEvidenceId: connection.observedEvidenceIds[0],
        }),
      },
    ]),
  );
  return Response.json(
    {
      domain: report?.domain ?? parsed.data,
      scanId: report?.id ?? null,
      favicon: report
        ? `/api/v1/domains/${encodeURIComponent(report.domain)}/favicon`
        : undefined,
      references,
      destinations: Array.from(destinations, ([label, citation]) => ({
        label,
        ...citation,
      })).slice(0, 30),
    },
    { headers },
  );
}
