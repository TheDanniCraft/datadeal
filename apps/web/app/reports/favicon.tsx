"use client";

import { useState } from "react";
import { Avatar } from "@heroui/react/avatar";
import { ReportIcon } from "../report/[domain]/report-icon";

/**
 * A site's icon, or a globe when it has none. A plain lazy image: Avatar.Image
 * fetches every icon at once, which is hundreds on the list of all reports.
 */
export function Favicon({
  domain,
  size,
}: {
  domain: string;
  size: "sm" | "lg";
}) {
  const [missing, setMissing] = useState(false);
  return (
    <Avatar
      aria-hidden="true"
      className={`${size === "lg" ? "size-10" : "size-6"} shrink-0 rounded-none bg-transparent`}
      size="sm"
    >
      {missing ? (
        <Avatar.Fallback className="bg-transparent text-muted">
          <ReportIcon name="globe" />
        </Avatar.Fallback>
      ) : (
        <img
          alt=""
          className="size-full rounded-md bg-white object-contain p-0.5"
          decoding="async"
          loading="lazy"
          onError={() => setMissing(true)}
          // An icon that failed before this ran fires no event any more.
          ref={(image) => {
            if (image?.complete && !image.naturalWidth) setMissing(true);
          }}
          src={`/api/v1/domains/${domain}/favicon`}
        />
      )}
    </Avatar>
  );
}
