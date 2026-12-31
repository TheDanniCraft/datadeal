"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

export type Verdict = "open" | "passed" | "failed" | "bot" | "caught";

const verdicts: Record<
  Verdict,
  { text: string; tone: string; mark?: ReactNode }
> = {
  open: { text: "Not verified", tone: "text-muted" },
  passed: {
    text: "Verified",
    tone: "text-success",
    mark: <path d="m6.5 12.5 3.5 3.5 7.5-8" />,
  },
  bot: {
    text: "Bot verified",
    tone: "text-danger",
    mark: <path d="m6.5 12.5 3.5 3.5 7.5-8" />,
  },
  caught: {
    text: "Bot detected",
    tone: "text-danger",
    mark: <path d="m8 8 8 8m0-8-8 8" />,
  },
  failed: {
    text: "Try again",
    tone: "text-warning",
    mark: <path d="m8 8 8 8m0-8-8 8" />,
  },
};

/** The line at the foot of a captcha that says whether it was passed. */
export function VerdictLine({ verdict }: { verdict: Verdict }) {
  const { text, tone, mark } = verdicts[verdict];
  return (
    <span
      role="status"
      className={`flex items-center gap-2 text-sm font-medium ${tone}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <circle
          cx={12}
          cy={12}
          r={10.5}
          strokeWidth={1.5}
          strokeDasharray={mark ? undefined : "3 3.6"}
          className={mark ? "fill-current" : "fill-none stroke-current"}
        />
        <g
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="fill-none stroke-background"
        >
          {mark}
        </g>
      </svg>
      {text}
    </span>
  );
}

/** A captcha as it would sit in a website: the task, its verdict and buttons. */
export function CaptchaBox({
  title,
  intro,
  verdict,
  actions,
  note,
  children,
}: {
  title: string;
  intro: string;
  verdict: Verdict;
  actions?: ReactNode;
  /** What the result means, shown below the captcha. */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <TryIt title={title} intro={intro}>
      <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-lg">
        <div className="grid gap-4 p-4 sm:p-5">{children}</div>
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-t border-separator bg-foreground/3 px-4 py-3 sm:px-5">
          <VerdictLine verdict={verdict} />
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
      </div>
      <div
        aria-live="polite"
        className="mx-auto w-full max-w-md text-pretty text-muted empty:hidden"
      >
        {note}
      </div>
    </TryIt>
  );
}

/** Lets a bot have a go at the captcha. */
export const WatchBot = ({
  better = false,
  ...props
}: {
  isDisabled?: boolean;
  onPress: () => void;
  /** The one that learned from the first bot's mistakes. */
  better?: boolean;
}) => (
  <Button size="sm" variant="secondary" {...props}>
    {better ? "Watch a better bot" : "Watch a bot"}
  </Button>
);

/** Plays a bot's steps one after another; stops when the captcha goes away. */
export function useReplay() {
  const run = useRef(0);
  const [playing, setPlaying] = useState(false);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  return {
    playing,
    /** Each step waits its milliseconds, then acts. */
    async play(steps: readonly (readonly [wait: number, act: () => void])[]) {
      const mine = ++run.current;
      setPlaying(true);
      for (const [wait, act] of steps) {
        await new Promise((done) => setTimeout(done, wait));
        if (run.current !== mine) return;
        act();
      }
      setPlaying(false);
    },
  };
}
