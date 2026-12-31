import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { appOrigin } from "@datadeal/config";
import { database } from "../lib/reports";
import { articleChanged, articles } from "../lib/articles";
import { cookiePath, cookies } from "../lib/cookies";
import { authorPath, authors, type AuthorSlug } from "../lib/authors";

/** Pages that stand on their own, most important first. */
const pages = [
  "/",
  "/reports",
  "/insights",
  "/methodology",
  "/learn",
  "/articles",
  "/cookies",
  "/about",
  "/pricing",
  "/developers",
  "/advertising-disclosure",
  "/reporting",
  "/terms",
  "/privacy",
  "/imprint",
];

/** Every page search engines should know, each article, and each report that has findings. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin = appOrigin();
  const reports = (await database?.publishedReportDomains()) ?? [];
  return [
    ...pages.map((path) => ({ url: origin + (path === "/" ? "" : path) })),
    ...articles.map((article) => ({
      url: `${origin}/articles/${article.slug}`,
      lastModified: articleChanged(article),
    })),
    ...cookies.map(({ slug }) => ({ url: origin + cookiePath(slug) })),
    ...Object.keys(authors).map((slug) => ({
      url: origin + authorPath(slug as AuthorSlug),
    })),
    ...reports.map(({ domain, scannedAt }) => ({
      url: `${origin}/report/${encodeURIComponent(domain)}`,
      // The driver may hand back the timestamp as text.
      lastModified: new Date(scannedAt).toISOString(),
    })),
  ];
}
