"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { publicPageCategory } from "../lib/umami";

type UmamiPayload = {
  website?: string;
  hostname?: string;
  language?: string;
  screen?: string;
};
type UmamiTracker = {
  track: (payload: (defaults: UmamiPayload) => object) => Promise<unknown>;
};

/** Global Privacy Control or Do Not Track opts the visitor out of counting. */
function privacySignal() {
  const scope = navigator as Navigator & {
    globalPrivacyControl?: boolean;
    msDoNotTrack?: string;
  };
  const dnt =
    scope.doNotTrack ??
    scope.msDoNotTrack ??
    (window as Window & { doNotTrack?: string }).doNotTrack;
  return scope.globalPrivacyControl === true || dnt === "1" || dnt === "yes";
}

let tracker: Promise<UmamiTracker | undefined> | undefined;

/**
 * Loads Umami's tracker from our own origin. It reports to the same
 * first-party path (proxied to Umami), never tracks on its own, and honours
 * Do Not Track. No recorder or heatmap script is loaded.
 */
function loadTracker(scriptPath: string, websiteId: string) {
  tracker ??= new Promise((resolve) => {
    const scope = window as Window & { umami?: UmamiTracker };
    const script = document.createElement("script");
    script.src = scriptPath;
    script.defer = true;
    script.dataset.websiteId = websiteId;
    script.dataset.hostUrl =
      window.location.origin + scriptPath.slice(0, scriptPath.lastIndexOf("/"));
    script.dataset.autoTrack = "false";
    script.dataset.doNotTrack = "true";
    script.dataset.excludeSearch = "true";
    script.dataset.excludeHash = "true";
    script.referrerPolicy = "no-referrer";
    script.onload = () => resolve(scope.umami);
    script.onerror = () => resolve(undefined);
    document.head.append(script);
  });
  return tracker;
}

/**
 * Self-hosted, cookieless Umami in reduced mode: no cookies or local storage,
 * so no consent prompt. Only coarse public page types are counted; titles,
 * referrers, search terms and report domains are never sent.
 */
export function AudienceMeasurement({
  scriptPath,
  websiteId,
}: {
  scriptPath: string;
  websiteId: string;
}) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => setAllowed(!privacySignal()), []);
  const pathname = usePathname();
  const consentPeriod = useRef<AbortController | null>(null);
  const visit = useRef({ pathname: "", sent: false });

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    consentPeriod.current = controller;
    return () => {
      controller.abort();
      consentPeriod.current = null;
    };
  }, [allowed]);

  useEffect(() => {
    const url = publicPageCategory(pathname);
    if (visit.current.pathname !== pathname) {
      // Retain only the coarse page type in this history entry so a reload or
      // back navigation to the same entry isn't counted twice.
      const resumed =
        !visit.current.pathname &&
        url &&
        history.state?.dataDealMeasuredPage === url;
      visit.current = { pathname, sent: Boolean(resumed) };
    }
    const signal = consentPeriod.current?.signal;
    if (!allowed || !signal || !url || visit.current.sent) return;
    // A cancelled render or Strict Mode effect replay never emits a pageview.
    const timer = window.setTimeout(() => {
      if (signal.aborted) return;
      visit.current.sent = true;
      history.replaceState({ ...history.state, dataDealMeasuredPage: url }, "");
      void loadTracker(scriptPath, websiteId)
        .then((umami) => {
          if (signal.aborted) return;
          // Replace the tracker's default payload: no title or referrer.
          return umami?.track(({ website, hostname, language, screen }) => ({
            website,
            hostname,
            language,
            screen,
            url,
          }));
        })
        .catch(() => {});
    }, 0);
    return () => window.clearTimeout(timer);
  }, [allowed, pathname, scriptPath, websiteId]);
  return null;
}
