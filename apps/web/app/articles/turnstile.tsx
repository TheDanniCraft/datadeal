"use client";

import { useEffect, useRef } from "react";

type Turnstile = {
  render(
    element: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: "flexible";
      language: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ): string | undefined;
  remove(widget: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let script: Promise<Turnstile> | undefined;
/** Loads Cloudflare's script once, and only when a form needs it. */
const load = () =>
  (script ??= new Promise<Turnstile>((resolve, reject) => {
    const element = document.createElement("script");
    element.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    element.async = true;
    element.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error());
    element.onerror = () => {
      element.remove();
      reject(new Error());
    };
    document.head.append(element);
  }).catch((error: unknown) => {
    script = undefined;
    throw error;
  }));

/** Cloudflare's check. A token works once: give it a new key for another. */
export function Turnstile({
  siteKey,
  onToken,
  onFailed,
}: {
  siteKey: string;
  onToken: (token: string | null) => void;
  onFailed: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onToken, onFailed });
  useEffect(() => {
    handlers.current = { onToken, onFailed };
  });
  useEffect(() => {
    let widget: string | undefined;
    let gone = false;
    load().then(
      (turnstile) => {
        if (gone || !box.current) return;
        widget = turnstile.render(box.current, {
          sitekey: siteKey,
          action: "newsletter",
          size: "flexible",
          language: "en",
          callback: (token) => handlers.current.onToken(token),
          "expired-callback": () => handlers.current.onToken(null),
          "error-callback": () => handlers.current.onFailed(),
        });
      },
      () => !gone && handlers.current.onFailed(),
    );
    return () => {
      gone = true;
      if (widget) window.turnstile?.remove(widget);
    };
  }, [siteKey]);
  return <div ref={box} className="min-h-16.25" />;
}
