"use client";

import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { textLink } from "../../../lib/link-style";
import { TryIt } from "./try-it";

const browsers = {
  chrome: {
    label: "Chrome",
    pick: "uBlock Origin Lite",
    href: "https://github.com/uBlockOrigin/uBOL-home",
    why: "The full version no longer runs in Chrome. Lite does the everyday work. AdGuard is the alternative if you want more settings.",
  },
  firefox: {
    label: "Firefox",
    pick: "uBlock Origin",
    href: "https://github.com/gorhill/uBlock",
    why: "The full version, in the browser where it works best according to its makers. Nothing else needed.",
  },
  edge: {
    label: "Edge",
    pick: "uBlock Origin Lite",
    href: "https://github.com/uBlockOrigin/uBOL-home",
    why: "Edge is switching off the full version, so start with the one that stays.",
  },
  safari: {
    label: "Safari",
    pick: "uBlock Origin Lite",
    href: "https://github.com/uBlockOrigin/uBOL-home",
    why: "For Mac, iPhone and iPad, free in the App Store. AdGuard works too.",
  },
  brave: {
    label: "Brave",
    pick: "Nothing",
    href: "https://brave.com/shields/",
    why: "Its blocker is called Shields, is built in and already switched on. You are done.",
  },
  android: {
    label: "Android",
    pick: "Firefox with uBlock Origin",
    href: "https://github.com/gorhill/uBlock",
    why: "Chrome on Android has no extensions. Firefox does, and you can use it next to Chrome.",
  },
} as const;
type Browser = keyof typeof browsers;

/** The blocker to install, by browser. */
export function BlockerFinder() {
  const [browser, setBrowser] = useState<Browser>("chrome");
  const { pick, href, why } = browsers[browser];
  return (
    <TryIt
      title="What should I install?"
      intro="Pick your browser. That’s the whole test."
    >
      <ToggleButtonGroup
        aria-label="Your browser"
        selectionMode="single"
        disallowEmptySelection
        isDetached
        size="sm"
        className="flex-wrap justify-start"
        selectedKeys={[browser]}
        onSelectionChange={(keys) => setBrowser([...keys][0] as Browser)}
      >
        {(Object.keys(browsers) as Browser[]).map((key) => (
          <ToggleButton key={key} id={key}>
            {browsers[key].label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div aria-live="polite" className="grid min-h-40 content-start gap-2">
        <p className="text-2xl! font-semibold tracking-tight">{pick}</p>
        <p className="text-muted">{why}</p>
        <p>
          <a className={textLink} href={href} rel="noopener">
            {browser === "brave" ? "About Shields" : "The project’s own page"}
          </a>
        </p>
      </div>
    </TryIt>
  );
}
