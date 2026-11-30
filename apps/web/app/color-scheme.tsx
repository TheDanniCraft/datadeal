"use client";

import { useEffect } from "react";

/**
 * Keeps the theme in step with the system setting. The inline script in the
 * layout sets it before the first paint; this also covers pages Next renders
 * in the browser (such as a 404), where that script never runs.
 */
export function ColorScheme() {
  useEffect(() => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = dark.matches
        ? "mouve-dark"
        : "mouve-light";
    };
    apply();
    dark.addEventListener("change", apply);
    return () => dark.removeEventListener("change", apply);
  }, []);
  return null;
}
