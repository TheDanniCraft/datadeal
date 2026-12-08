import { connection, NextResponse } from "next/server";
import { appOrigin } from "@datadeal/config";
import { database } from "../../../lib/reports";

/** “I’m feeling lucky”: a rated report picked at random. */
export async function GET() {
  await connection();
  const reports = (
    (await database?.recentPublishedDomains({ limit: 200 })) ?? []
  ).filter(({ score }) => score !== null);
  const pick = reports[Math.floor(Math.random() * reports.length)];
  const response = NextResponse.redirect(
    new URL(pick ? `/report/${pick.domain}` : "/reports", appOrigin()),
  );
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
