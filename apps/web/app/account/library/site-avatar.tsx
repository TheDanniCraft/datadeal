"use client";

import { Avatar } from "@heroui/react/avatar";

/** A site's favicon, falling back to its first letter. */
export function SiteAvatar({ domain, src }: { domain: string; src?: string }) {
  return (
    <Avatar size="sm" aria-hidden="true" className="size-7 rounded-md">
      {src && (
        <Avatar.Image
          className="size-full rounded-md bg-white object-contain p-0.5"
          alt=""
          src={src}
        />
      )}
      <Avatar.Fallback className="rounded-md text-xs font-semibold text-muted uppercase">
        {domain[0]}
      </Avatar.Fallback>
    </Avatar>
  );
}
