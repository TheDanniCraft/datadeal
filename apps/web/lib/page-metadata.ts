import type { Metadata } from "next";
import { appOrigin, brand } from "@datadeal/config";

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
}: {
  path: string;
  title: string;
  description: string;
  index?: boolean;
}): Metadata {
  const url = appOrigin() + (path === "/" ? "" : path);
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    ...(index
      ? { alternates: { canonical: url } }
      : { robots: { index: false, follow: true } }),
    openGraph: {
      title,
      description,
      url,
      siteName: brand.name,
      type: "website",
    },
  };
}

/**
 * Give the rating of a report that has something to say; a site without one
 * stays out of search. A report can have findings and still no score.
 */
export function reportMetadata(
  domain: string,
  report?: { score: number | null; grade: string },
): Metadata {
  const path = `/report/${encodeURIComponent(domain)}`;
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
        title: `${domain} privacy report`,
        description: `What DataDeal found out about ${domain} and your data, from its scan and its privacy policy.`,
      })
    : pageMetadata({
        path,
        title: `${domain} privacy report: ${report.score}/100`,
        description: `DataDeal rates ${domain} ${report.score}/100 for privacy (${report.grade}). See the cookies, trackers and outside companies found in the scan, and what its privacy policy says.`,
      });
}
