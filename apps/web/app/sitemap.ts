import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { appOrigin } from "@datadeal/config";
import { database } from "../lib/reports";

/** Pages that stand on their own, most important first. */
const pages = [
  "/",
  "/reports",
  "/insights",
  "/data-flow",
  "/methodology",
  "/learn",
  "/pricing",
  "/developers",
  "/advertising-disclosure",
  "/reporting",
  "/terms",
  "/privacy",
  "/imprint",
];

/** Every page search engines should know, with each published report. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = appOrigin();
  const reports = (await database?.publishedReportDomains()) ?? [];
  return [
    ...pages.map((path) => ({ url: origin + (path === "/" ? "" : path) })),
    ...reports.map(({ domain, scannedAt }) => ({
      url: `${origin}/report/${encodeURIComponent(domain)}`,
      // The driver may hand back the timestamp as text.
      lastModified: new Date(scannedAt).toISOString(),
    })),
  ];
}
