"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { adsenseScriptId, loadsAdsenseTag } from "./tag-pages";

/** Loads AdSense on the pages that may carry it. */
export function AdsenseTag({
  src,
  reports,
}: {
  src: string;
  reports: boolean;
}) {
  if (!loadsAdsenseTag(usePathname(), reports)) return null;
  return (
    // After hydration: the tag inserts its own scripts into <head>.
    <Script
      id={adsenseScriptId}
      src={src}
      strategy="afterInteractive"
      crossOrigin="anonymous"
    />
  );
}
