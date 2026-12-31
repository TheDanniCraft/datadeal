"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { heartsPerVisit } from "../../../lib/article-hearts";

const heart =
  "M32 56c-2 0-3.7-.8-5.2-2C12.6 43 4 34.4 4 21.8 4 12.5 11 5.5 19.6 5.5c5.2 0 9.7 2.5 12.4 6.7 2.7-4.2 7.2-6.7 12.4-6.7C53 5.5 60 12.5 60 21.8 60 34.4 51.4 43 37.2 54c-1.5 1.2-3.2 2-5.2 2z";

/** Fast at first, then settling: how everything here moves. */
const settle = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Plays an animation, unless the reader asked for less motion. */
function play(
  element: Element | null,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  if (!element || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  return element.animate(frames, options);
}

/** The small "+1" behind the number: there at once, gone in a moment. */
function Note({ text }: { text: string }) {
  const span = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const max = text === "MAX";
    const animation = span.current!.animate(
      [
        { transform: `translateY(0) scale(${max ? 0.65 : 1})`, opacity: 1 },
        {
          transform: `translateY(${max ? -5 : -12}px) scale(${max ? 1.2 : 1})`,
          opacity: 0,
        },
      ],
      {
        duration: 1500,
        easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
        fill: "both",
      },
    );
    return () => animation.cancel();
  }, [text]);
  return (
    <span
      ref={span}
      aria-hidden="true"
      className="absolute top-0 left-full ml-1 origin-left text-xs leading-4 font-bold whitespace-nowrap text-muted motion-reduce:hidden"
    >
      {text}
    </span>
  );
}

const confetti = [
  ["#ff9a6b", 58, -34],
  ["#ffc53d", 40, 34],
  ["#7c6cff", 12, -50],
  ["#ff4f7b", -36, -42],
  ["#3ecf8e", -58, -8],
  ["#ffc53d", -40, 32],
  ["#7c6cff", 4, 46],
  ["#3ecf8e", 62, 6],
] as const;

/** Little hearts and dots that burst out once, when the heart is full. */
function Confetti() {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    [...box.current!.children].forEach((piece, index) => {
      const [, x, y] = confetti[index]!;
      const turn = index % 2 ? 160 : -160;
      play(
        piece,
        [
          { transform: "translate(0, 0) rotate(0) scale(0.4)", opacity: 1 },
          {
            transform: `translate(${x * 0.97}px, ${y * 0.97}px) rotate(${turn * 0.9}deg) scale(1)`,
            opacity: 1,
            offset: 0.45,
          },
          {
            transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1)`,
            opacity: 0,
          },
        ],
        { duration: 900, easing: settle, fill: "both" },
      );
    });
  }, []);
  return (
    <span
      ref={box}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center motion-reduce:hidden"
    >
      {confetti.map(([color, x, y], index) => (
        <svg
          key={`${x} ${y}`}
          viewBox="0 0 64 60"
          className="col-start-1 row-start-1 size-2.5 opacity-0"
          fill={color}
        >
          {index % 3 === 2 ? (
            <circle cx={32} cy={30} r={22} />
          ) : (
            <path d={heart} />
          )}
        </svg>
      ))}
    </span>
  );
}

/** Friendly from the start, and laughing once the heart is full. */
function Face({ happy }: { happy: boolean }) {
  return (
    <g
      className={happy ? "text-[#4a0a22]" : "text-foreground"}
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {happy ? (
        <>
          <path d="M17.5 27.5q3.5-5 7 0M39.5 27.5q3.5-5 7 0" />
          <path d="M26 32.5h12q-.6 7.5-6 7.5t-6-7.5z" fill="currentColor" />
          <path d="M29.5 38.3q2.5-1.9 5 0" stroke="#ff8fa9" strokeWidth={2.2} />
        </>
      ) : (
        <>
          <g fill="currentColor" stroke="none">
            <ellipse cx={21.5} cy={26} rx={2.5} ry={3.1} />
            <ellipse cx={42.5} cy={26} rx={2.5} ry={3.1} />
          </g>
          <path d="M26.5 32.5q5.5 5.5 11 0" />
        </>
      )}
      <g fill="#ff7d9c" stroke="none" opacity={0.55}>
        <ellipse cx={15.5} cy={32} rx={3.4} ry={2} />
        <ellipse cx={48.5} cy={32} rx={3.4} ry={2} />
      </g>
    </g>
  );
}

/**
 * A heart that fills with every press. The page forgets who pressed it: only
 * the total is kept, and nothing is stored in the browser.
 */
export function ArticleHeart({ slug }: { slug: string }) {
  const [total, setTotal] = useState<number>();
  const [given, setGiven] = useState(0);
  const [presses, setPresses] = useState(0);
  const id = useId();
  const jumper = useRef<HTMLSpanElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const unsent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const url = `/api/v1/articles/${slug}/hearts`;
  const full = given >= heartsPerVisit;

  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then((response) => (response.ok ? response.json() : undefined))
      .then((answer) => answer && setTotal(answer.hearts))
      .catch(() => {});
    return () => abort.abort();
  }, [url]);

  // A full heart jumps for joy, for about five seconds after each press.
  useEffect(() => {
    if (!full) return;
    const jumping = play(
      jumper.current,
      [{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }],
      {
        duration: 400,
        easing: "cubic-bezier(0.2, 0.7, 0.4, 1)",
        direction: "alternate",
        iterations: 12,
      },
    );
    return () => jumping?.cancel();
  }, [full, presses]);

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

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        {full && <Confetti />}
        <Button
          isIconOnly
          variant="ghost"
          aria-label={full ? "Thank you" : "Give this article a heart"}
          className="group size-18 min-w-18 overflow-visible rounded-full bg-transparent! shadow-none! transform-none!"
          onPress={() => {
            play(
              drawing.current,
              [
                { transform: "scale(1) rotate(0)" },
                { transform: "scale(1.14) rotate(-7deg)", offset: 0.25 },
                { transform: "scale(0.98) rotate(5deg)", offset: 0.55 },
                { transform: "scale(1.02) rotate(-2deg)", offset: 0.8 },
                { transform: "scale(1) rotate(0)" },
              ],
              { duration: 320, easing: "ease-out" },
            );
            setPresses(presses + 1);
            if (full) return;
            setGiven(given + 1);
            setTotal(total + 1);
            unsent.current++;
            // One request for a burst of presses.
            clearTimeout(timer.current);
            timer.current = setTimeout(send, 800);
          }}
        >
          <span ref={jumper} className="block">
            <span className="block transition-[scale,rotate] duration-500 ease-out group-hover:scale-110 group-hover:-rotate-8 motion-reduce:transition-none">
              <svg
                ref={drawing}
                viewBox="0 0 64 60"
                aria-hidden="true"
                className="m-0! size-14 overflow-visible"
              >
                <defs>
                  <linearGradient
                    id={`${id}colour`}
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="1"
                  >
                    <stop offset="0" stopColor="#ff9a6b" />
                    <stop offset="0.45" stopColor="#ff4f7b" />
                    <stop offset="1" stopColor="#d81b60" />
                  </linearGradient>
                  <clipPath id={`${id}level`}>
                    <rect
                      width={64}
                      height={60}
                      className="transition-transform duration-600 motion-reduce:transition-none"
                      style={{
                        transform: `translateY(${58 - (56 * given) / heartsPerVisit}px)`,
                        transitionTimingFunction: settle,
                      }}
                    />
                  </clipPath>
                </defs>
                <path d={heart} className="fill-foreground/15" />
                <path
                  d={heart}
                  fill={`url(#${id}colour)`}
                  clipPath={`url(#${id}level)`}
                />
                <Face happy={full} />
              </svg>
            </span>
          </span>
        </Button>
      </div>
      <p className="relative text-xl leading-8 font-semibold tabular-nums">
        <span
          aria-live="polite"
          className={given ? "text-[#ff4f7b]" : "text-muted"}
        >
          {total.toLocaleString("en")}
        </span>
        {presses > 0 && <Note key={presses} text={full ? "MAX" : "+1"} />}
      </p>
    </div>
  );
}
