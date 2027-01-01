"use client";

import { Button } from "@heroui/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { adsenseScriptId } from "./tag-pages";

type FundingChoices = {
  callbackQueue?: (() => void)[];
  showRevocationMessage?: () => void;
};

export function showGooglePrivacySettings() {
  // Reports can go without the tag; the privacy page has it.
  if (!document.getElementById(adsenseScriptId)) {
    window.location.assign("/privacy#reports");
    return;
  }
  const scope = window as Window & { googlefc?: FundingChoices };
  scope.googlefc = scope.googlefc || {};
  scope.googlefc.callbackQueue = scope.googlefc.callbackQueue || [];
  let shown = false;
  scope.googlefc.callbackQueue.push(() => {
    shown = true;
    scope.googlefc?.showRevocationMessage?.();
  });
  // Google only runs the queue where a consent message is published.
  window.setTimeout(() => {
    if (!shown) window.location.assign("/privacy#reports");
  }, 2000);
}

/**
 * Opens Google's consent message so the visitor can change their choice.
 * Without the AdSense tag it links to the privacy page, or renders nothing.
 */
export function PrivacySettingsLink({
  children = "Privacy settings",
  className,
  hideWithoutAds = false,
}: {
  children?: ReactNode;
  className?: string;
  hideWithoutAds?: boolean;
}) {
  const [ads, setAds] = useState(false);
  useEffect(() => {
    // The layout marks <html> when it loads the AdSense tag (non-Pro visitors).
    setAds(document.documentElement.dataset.ads === "adsense");
  }, []);
  if (!ads)
    return hideWithoutAds ? null : (
      <Link className={className} href="/privacy#reports">
        {children}
      </Link>
    );
  // Callers that pass their own button or link classes keep a plain button.
  if (className)
    return (
      <button
        type="button"
        className={className}
        onClick={showGooglePrivacySettings}
      >
        {children}
      </button>
    );
  return (
    <Button size="sm" variant="ghost" onPress={showGooglePrivacySettings}>
      {children}
    </Button>
  );
}
