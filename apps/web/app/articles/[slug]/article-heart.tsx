"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { heartsPerVisit } from "../../../lib/article-hearts";

const heart =
  "M32 56c-2 0-3.7-.8-5.2-2C12.6 43 4 34.4 4 21.8 4 12.5 11 5.5 19.6 5.5c5.2 0 9.7 2.5 12.4 6.7 2.7-4.2 7.2-6.7 12.4-6.7C53 5.5 60 12.5 60 21.8 60 34.4 51.4 43 37.2 54c-1.5 1.2-3.2 2-5.2 2z";

/** Plays an animation, unless the reader asked for less motion. */
function play(
  element: Element | null,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  element.animate(frames, options);
}

/** One small hop per press, and a few happy ones when the heart is full. */
const press = [
  { transform: "scale(1)" },
  { transform: "scale(0.82)", offset: 0.3 },
  { transform: "scale(1.12)", offset: 0.65 },
  { transform: "scale(1)" },
];
const joy = [
  { transform: "translateY(0) scale(1)" },
  { transform: "translateY(2px) scale(1.18, 0.8)", offset: 0.12 },
  {
    transform: "translateY(-16px) scale(0.92, 1.12) rotate(-9deg)",
    offset: 0.3,
  },
  { transform: "translateY(0) scale(1.14, 0.86)", offset: 0.46 },
  {
    transform: "translateY(-9px) scale(0.96, 1.06) rotate(8deg)",
    offset: 0.62,
  },
  { transform: "translateY(0) scale(1.08, 0.93)", offset: 0.76 },
  { transform: "translateY(-3px) scale(1)", offset: 0.88 },
  { transform: "translateY(0) scale(1)" },
];

/** The "+1" that floats up from the heart. */
function Rising({ text, onDone }: { text: string; onDone: () => void }) {
  const span = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    const animation = span.current!.animate(
      [
        { transform: "translate(-50%, 0) scale(0.6)", opacity: 0 },
        {
          transform: "translate(-50%, -14px) scale(1)",
          opacity: 1,
          offset: 0.25,
        },
        { transform: "translate(-50%, -34px) scale(1)", opacity: 0 },
      ],
      { duration: 800, easing: "ease-out", fill: "both" },
    );
    animation.onfinish = () => done.current();
    return () => animation.cancel();
  }, []);
  return (
    <span
      ref={span}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-1/2 text-sm font-bold whitespace-nowrap text-danger motion-reduce:hidden"
    >
      {text}
    </span>
  );
}

/**
 * A heart that fills with every press. The page forgets who pressed it: only
 * the total is kept, and nothing is stored in the browser.
 */
export function ArticleHeart({ slug }: { slug: string }) {
  const [total, setTotal] = useState<number>();
  const [given, setGiven] = useState(0);
  const [rising, setRising] = useState<{ id: number; text: string }[]>([]);
  const nextId = useRef(0);
  const drawing = useRef<SVGSVGElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const unsent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const url = `/api/v1/articles/${slug}/hearts`;

  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then((response) => (response.ok ? response.json() : undefined))
      .then((answer) => answer && setTotal(answer.hearts))
      .catch(() => {});
    return () => abort.abort();
  }, [url]);

  // Every new number rolls in from below.
  useEffect(() => {
    if (!given) return;
    play(
      count.current,
      [
        { transform: "translateY(70%)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration: 220, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.3)" },
    );
  }, [given]);

  // Without a count there is nowhere to add to.
  if (total === undefined) return null;

  const send = () => {
    const hearts = unsent.current;
    unsent.current = 0;
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hearts }),
      keepalive: true,
    }).catch(() => {});
  };
  const full = given >= heartsPerVisit;

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <Button
          isIconOnly
          variant="ghost"
          aria-label={full ? "Thank you" : "Give this article a heart"}
          className="size-18 min-w-18 rounded-full bg-transparent! transform-none!"
          onPress={() => {
            const last = given + 1 >= heartsPerVisit;
            play(drawing.current, last ? joy : press, {
              duration: last ? 1100 : 260,
              easing: "ease-in-out",
            });
            setRising((now) => [
              ...now,
              { id: nextId.current++, text: last ? "Max!" : "+1" },
            ]);
            if (full) return;
            setGiven(given + 1);
            setTotal(total + 1);
            unsent.current++;
            // One request for a burst of presses.
            clearTimeout(timer.current);
            timer.current = setTimeout(send, 800);
          }}
        >
          <svg
            ref={drawing}
            viewBox="0 0 64 60"
            aria-hidden="true"
            className="m-0! size-14 origin-bottom overflow-visible"
          >
            <defs>
              <linearGradient id="heart-colour" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff9a6b" />
                <stop offset="0.45" stopColor="#ff4f7b" />
                <stop offset="1" stopColor="#d81b60" />
              </linearGradient>
              <clipPath id="heart-level">
                <rect
                  width={64}
                  height={60}
                  className="transition-transform duration-300 ease-out motion-reduce:transition-none"
                  style={{
                    transform: `translateY(${58 - (56 * given) / heartsPerVisit}px)`,
                  }}
                />
              </clipPath>
            </defs>
            <path d={heart} className="fill-foreground/15" />
            <path
              d={heart}
              fill="url(#heart-colour)"
              clipPath="url(#heart-level)"
            />
          </svg>
        </Button>
        {rising.map(({ id, text }) => (
          <Rising
            key={id}
            text={text}
            onDone={() =>
              setRising((now) => now.filter((one) => one.id !== id))
            }
          />
        ))}
      </div>
      <p aria-live="polite" className="overflow-hidden">
        <span
          ref={count}
          className="block text-2xl leading-8 font-semibold text-foreground tabular-nums"
        >
          {total.toLocaleString("en")}
        </span>
        <span className="block text-sm text-muted">
          {full ? "Max. Thank you!" : "Liked it?"}
        </span>
      </p>
    </div>
  );
}
