import type { Metadata } from "next";
import { appOrigin, brand } from "@datadeal/config";

/** Pages with their own preview picture, drawn by app/share/[page]. */
const sharePages = [
  "home",
  "reports",
  "insights",
  "methodology",
  "learn",
  "articles",
  "about",
  "pricing",
  "developers",
  "privacy",
  "terms",
  "imprint",
  "reporting",
  "advertising-disclosure",
] as const;
export type SharePage = (typeof sharePages)[number];
export const isSharePage = (page: string): page is SharePage =>
  sharePages.some((name) => name === page);

/** Search engines cut titles at about 60 characters: the name goes first. */
export const searchTitle = (title: string, whole = false) =>
  whole || `${title} · ${brand.name}`.length > 60 ? { absolute: title } : title;

/**
 * What search results and link previews say about a page. The canonical URL
 * leaves out filters and other query parameters. Pages with `index: false`
 * stay out of search and out of the sitemap.
 */
export function pageMetadata({
  path,
  title,
  description,
  index = true,
  image,
}: {
  path: string;
  title: string;
  description: string;
  index?: boolean;
  /** Path of the preview picture; by default the page's own, or the home one. */
  image?: string;
}): Metadata {
  const page = path.slice(1);
  const picture = {
    url: appOrigin() + (image ?? `/share/${isSharePage(page) ? page : "home"}`),
    width: 1200,
    height: 630,
    alt: title,
  };
  const url = appOrigin() + (path === "/" ? "" : path);
  return {
    title: searchTitle(title, path === "/"),
    description,
    ...(index
      ? {
          alternates: {
            canonical: url,
            // Feed readers find the articles from any of their pages.
            ...(path.startsWith("/articles") && {
              types: {
                "application/rss+xml": appOrigin() + "/articles/feed.xml",
              },
            }),
          },
        }
      : { robots: { index: false, follow: true } }),
    openGraph: {
      title,
      description,
      url,
      siteName: brand.name,
      type: "website",
      images: [picture],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [picture],
    },
  };
}

/**
 * Give the rating of a report that has something to say; a site without one
 * stays out of search. A report can have findings and still no score.
 */
export function reportMetadata(
  domain: string,
  report?: { scanId: string; score: number | null; grade: string },
): Metadata {
  const path = `/report/${encodeURIComponent(domain)}`;
  // The scan ID makes apps that cached an older picture load the new one.
  const image = `${path}/image?scan=${report?.scanId}`;
  if (!report)
    return pageMetadata({
      path,
      title: `${domain} privacy report`,
      description: `DataDeal has no findings for ${domain} yet.`,
      index: false,
    });
  return report.score === null
    ? pageMetadata({
        path,
        image,
        title: `${domain} privacy report`,
        description: `What DataDeal found out about ${domain} and your data, from its scan and its privacy policy.`,
      })
    : pageMetadata({
        path,
        image,
        title: `${domain} privacy report: ${report.score}/100`,
        description: `DataDeal rates ${domain} ${report.score}/100 for privacy (${report.grade}). See the cookies, trackers and outside companies found in the scan, and what its privacy policy says.`,
      });
}
