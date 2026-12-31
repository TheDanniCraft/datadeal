import type { ReactNode } from "react";
import { cardVariants } from "@heroui/styles";
import { ReportIcon } from "../../report/[domain]/report-icon";

/** The main points of an article, set apart so a hurried reader finds them. */
export function ShortVersion({ children }: { children: ReactNode }) {
  return (
    <aside
      aria-label="The short version"
      className={cardVariants().base({
        className: "mt-8 gap-4 p-6 md:p-7 [&_li]:mt-3 [&_ul]:mt-0",
      })}
    >
      <p className="flex items-center gap-2 text-lg font-semibold tracking-tight">
        <span className="text-accent">
          <ReportIcon name="glance" />
        </span>
        The short version
      </p>
      <div>{children}</div>
    </aside>
  );
}

/** Advice for the reader: the section to come back to. */
export function Advice({ children }: { children: ReactNode }) {
  return (
    <div className="mt-12 rounded-3xl bg-accent-soft p-6 md:p-7 [&_li]:mt-3 [&>h2]:mt-0">
      {children}
    </div>
  );
}

/** How the figures came about: complete, but quieter than the article. */
export function Method({ children }: { children: ReactNode }) {
  return (
    <div className="mt-12 border-t border-border pt-8 text-sm text-muted [&>h2]:mt-0 [&>h2]:text-lg [&>h2]:text-foreground">
      {children}
    </div>
  );
}

/** One sentence worth stopping at. */
export function Highlight({ children }: { children: ReactNode }) {
  return (
    <div className="my-10 text-2xl leading-snug font-semibold tracking-tight text-balance text-accent md:text-3xl">
      {children}
    </div>
  );
}
