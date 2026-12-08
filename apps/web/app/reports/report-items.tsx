"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Avatar } from "@heroui/react/avatar";
import { Chip } from "@heroui/react/chip";
import { ScrollShadow } from "@heroui/react";
import { ReportIcon } from "../report/[domain]/report-icon";

export type ReportItem = {
  domain: string;
  score: number;
  grade: string;
  /** "3 h ago", for the feed. */
  ago?: string;
};

function Favicon({ domain, size }: { domain: string; size: "sm" | "lg" }) {
  const box = size === "lg" ? "size-10" : "size-6";
  return (
    <Avatar
      aria-hidden="true"
      className={`${box} shrink-0 rounded-none bg-transparent`}
      size="sm"
    >
      <Avatar.Image
        alt=""
        className="size-full rounded-md bg-white object-contain p-0.5"
        src={`/api/v1/domains/${domain}/favicon`}
      />
      <Avatar.Fallback className="bg-transparent text-muted">
        <ReportIcon name="globe" />
      </Avatar.Fallback>
    </Avatar>
  );
}

function Score({
  score,
  grade,
  size,
}: {
  score: number;
  grade: string;
  size: "sm" | "lg";
}) {
  return (
    <Chip
      aria-label={`${score} out of 100, ${grade}`}
      className={`${size === "lg" ? "h-10 w-12 rounded-xl" : "h-7 w-9 rounded-lg"} shrink-0 justify-center bg-[color-mix(in_oklab,var(--rating,var(--muted))_12%,var(--surface))] p-0 text-[var(--rating,var(--muted))]`}
      data-rating={grade.toLowerCase()}
    >
      <Chip.Label
        aria-hidden="true"
        className={`${size === "lg" ? "text-lg" : "text-sm"} leading-none font-semibold tabular-nums`}
      >
        {score}
      </Chip.Label>
    </Chip>
  );
}

/** One report on a single line: favicon, domain, optional time, score. */
export function ReportRow({ report }: { report: ReportItem }) {
  return (
    <Link
      className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-secondary"
      href={`/report/${report.domain}`}
    >
      <Favicon domain={report.domain} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {report.domain}
        </span>
        {report.ago && (
          <span className="block text-xs text-muted">{report.ago}</span>
        )}
      </span>
      <Score grade={report.grade} score={report.score} size="sm" />
    </Link>
  );
}

/** A row of reports to scroll sideways, each a small tile. */
export function ReportShelf({ reports }: { reports: ReportItem[] }) {
  return (
    <ScrollShadow hideScrollBar orientation="horizontal" size={48}>
      <ul className="flex snap-x gap-3 pb-1">
        {reports.map((report) => (
          <li className="snap-start" key={report.domain}>
            <Link
              className="grid w-44 gap-4 rounded-2xl bg-surface p-4 hover:bg-surface-secondary"
              href={`/report/${report.domain}`}
            >
              <span className="flex items-start justify-between gap-2">
                <Favicon domain={report.domain} size="lg" />
                <Score grade={report.grade} score={report.score} size="lg" />
              </span>
              <span className="grid gap-0.5">
                <span className="truncate text-sm font-semibold">
                  {report.domain}
                </span>
                <span className="text-xs text-muted">{report.grade}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </ScrollShadow>
  );
}

/** How often the feed asks the server for newly published reports. */
const refreshMs = 30_000;

/**
 * The newest reports, refreshed while the page is open: one published since
 * slides in at the top and pushes the oldest out.
 */
export function LiveFeed({ reports }: { reports: ReportItem[] }) {
  const router = useRouter();
  const seen = useRef<Set<string> | null>(null);
  const items = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, refreshMs);
    return () => clearInterval(timer);
  }, [router]);

  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(reports.map(({ domain }) => domain));
    // Nothing slides in on the first render, only what arrives later.
    if (
      !before ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    for (const { domain } of reports)
      if (!before.has(domain))
        items.current.get(domain)?.animate(
          [
            { opacity: 0, transform: "translateY(-0.5rem)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 400, easing: "cubic-bezier(0.2, 0, 0, 1)" },
        );
  }, [reports]);

  return (
    <ol
      aria-live="polite"
      className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
    >
      {reports.map((report) => (
        <li
          key={report.domain}
          ref={(node) => {
            if (node) items.current.set(report.domain, node);
            else items.current.delete(report.domain);
          }}
        >
          <ReportRow report={report} />
        </li>
      ))}
    </ol>
  );
}
