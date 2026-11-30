"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@heroui/react";

/**
 * Share a fact's page (the device's share sheet where there is one,
 * otherwise copy the link) and download its picture.
 */
export function ShareFact({
  path,
  title,
  size = "md",
}: {
  /** The fact page, relative to the site. */
  path: string;
  title: string;
  size?: "sm" | "md";
}) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = new URL(path, window.location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the share sheet is not a failure.
        if ((error as Error).name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button size={size} variant="primary" onPress={share}>
        {copied ? "Link copied" : "Share"}
      </Button>
      <a
        href={path + "/image"}
        download="datadeal-fact.png"
        className={buttonVariants({ size, variant: "outline" })}
      >
        Download image
      </a>
    </div>
  );
}
