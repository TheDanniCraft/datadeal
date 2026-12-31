import type { ReactNode } from "react";
import { cardVariants } from "@heroui/styles";

/**
 * The frame of an interactive part of an article: a little wider than the
 * text, so it reads as a stop on the way.
 */
export function TryIt({
  title,
  intro,
  children,
}: {
  title: string;
  /** What to do, in a sentence or two. */
  intro: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cardVariants().base({
        className:
          "my-10 gap-6 p-5 text-base sm:p-7 lg:-mx-7 [&_p]:mt-0! [&_p]:text-base",
      })}
    >
      <div className="grid gap-1.5">
        <p className="text-xl! leading-snug font-semibold tracking-tight">
          {title}
        </p>
        <p className="text-muted">{intro}</p>
      </div>
      {children}
    </section>
  );
}

/** What a demo found out: a name and a value per row. */
export function Findings({
  rows,
}: {
  rows: readonly (readonly [name: string, value: string])[];
}) {
  return (
    <dl className="divide-y divide-separator text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-6 py-2.5">
          <dt className="text-muted">{name}</dt>
          <dd className="text-end font-medium wrap-anywhere tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
