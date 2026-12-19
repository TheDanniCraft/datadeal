"use client";

import { useSyncExternalStore } from "react";
import { ReportAdvertisement } from "../../report/[domain]/report-advertisement";

// The layout marks the page when AdSense may run: on, and the visitor isn't Pro.
const adsAllowed = () => document.documentElement.dataset.ads === "adsense";

/**
 * An ad between an article's sections, the same unit free reports show.
 * Reading the layout's mark keeps the article itself static.
 */
export function ArticleAd({
  slot,
  samplePath,
}: {
  slot?: string;
  samplePath?: string;
}) {
  const allowed = useSyncExternalStore(
    () => () => {},
    adsAllowed,
    () => false,
  );
  if (samplePath) return <ReportAdvertisement samplePath={samplePath} />;
  return allowed && slot ? <ReportAdvertisement slot={slot} /> : null;
}
