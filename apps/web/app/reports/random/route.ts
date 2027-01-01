import { connection, NextResponse } from "next/server";
import { appOrigin } from "@datadeal/config";
import { publishedReports } from "../../../lib/published-reports";

/** “I’m feeling lucky”: a rated report picked at random. */
export async function GET() {
  await connection();
  const reports = (await publishedReports()).filter(
    ({ score }) => score !== null,
  );
  const pick = reports[Math.floor(Math.random() * reports.length)];
  const response = NextResponse.redirect(
    new URL(pick ? `/report/${pick.domain}` : "/reports", appOrigin()),
  );
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
