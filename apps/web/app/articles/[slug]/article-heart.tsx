"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { heartsPerVisit } from "../../../lib/article-hearts";

const heart =
  "M32 54C14 41 6 31 6 20A13 13 0 0 1 32 16 13 13 0 0 1 58 20C58 31 50 41 32 54Z";

/**
 * A heart that fills with every press. The page forgets who
 * pressed it: only the total is kept, and nothing is stored in the browser.
 */
export function ArticleHeart({ slug }: { slug: string }) {
  const [total, setTotal] = useState<number>();
  const [given, setGiven] = useState(0);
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
  // The heart reaches from 54 up to almost 4; the last press fills it past the top.
  const level = 54 - (52 * given) / heartsPerVisit;
  return (
    <div className="flex items-center gap-3">
      <Button
        isIconOnly
        variant="ghost"
        aria-label={full ? "Thank you" : "Give this article a heart"}
        className="size-16 min-w-16 transition-transform duration-150 active:scale-90 motion-reduce:transition-none"
        onPress={() => {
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
          viewBox="0 0 64 60"
          aria-hidden="true"
          className="m-0! size-12 overflow-visible"
        >
          <clipPath id="heart-shape">
            <path d={heart} />
          </clipPath>
          <path d={heart} className="fill-foreground/15" />
          <g clipPath="url(#heart-shape)">
            <rect
              width={64}
              height={60}
              className="fill-danger transition-transform duration-300 motion-reduce:transition-none"
              style={{ transform: `translateY(${given ? level : 60}px)` }}
            />
          </g>
          {/* The light on its shoulder. */}
          <path
            d="M13 21a7.5 7.5 0 0 1 6-7.5"
            className={`fill-none stroke-white transition-opacity duration-300 ${full ? "opacity-70" : "opacity-20"}`}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          {full && (
            <path
              d={heart}
              className="origin-center animate-ping fill-danger [animation-fill-mode:forwards] [animation-iteration-count:1] [transform-box:fill-box] motion-reduce:hidden"
            />
          )}
        </svg>
      </Button>
      <p aria-live="polite" className="text-sm text-muted">
        <span className="block text-lg font-semibold text-foreground tabular-nums">
          {total.toLocaleString("en")}
        </span>
        {full ? "Thank you!" : given ? "Keep going" : "Liked it? Tap the heart"}
      </p>
    </div>
  );
}
