"use client";

import { useState } from "react";
import { Button } from "@heroui/react";

/** Where each bite goes, in the order they are taken. */
const bites = [
  [86, 18, 21],
  [14, 26, 22],
  [80, 80, 26],
  [24, 84, 25],
  [50, 48, 60],
];
const chips = [
  [38, 30, 5],
  [62, 42, 6],
  [34, 58, 6],
  [56, 70, 5],
  [50, 14, 4],
];
const remarks = [
  "The zero is a cookie. Go on, take a bite.",
  "Good, isn’t it?",
  "Don’t worry, nobody is counting.",
  "It was going to expire anyway.",
  "One bite left.",
  "Cookie deleted. If only it were always this easy.",
];

/** “404” with a cookie for its zero, which can be eaten. */
export function CookieZero() {
  const [eaten, setEaten] = useState(0);
  const gone = eaten === bites.length;
  return (
    <div className="grid justify-items-center gap-4">
      <div className="flex items-center gap-1 text-[7rem] leading-none font-bold tracking-tighter text-foreground md:gap-2 md:text-[11rem]">
        <span aria-hidden="true">4</span>
        <Button
          isIconOnly
          variant="ghost"
          aria-label={gone ? "Bake a new cookie" : "Take a bite of the cookie"}
          className="size-28 min-w-28 rounded-full text-warning transition-transform duration-150 active:scale-90 motion-reduce:transition-none md:size-40 md:min-w-40"
          onPress={() => setEaten(gone ? 0 : eaten + 1)}
        >
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="m-0! size-24 md:size-36"
          >
            <mask id="cookie-bites">
              <rect width={100} height={100} fill="white" />
              {bites.slice(0, eaten).map(([x, y, r]) => (
                <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill="black" />
              ))}
            </mask>
            {gone ? (
              // A few crumbs are all that's left.
              [
                [30, 78, 3],
                [44, 84, 2],
                [58, 79, 3.5],
                [70, 85, 2],
              ].map(([x, y, r]) => (
                <circle key={x} cx={x} cy={y} r={r} className="fill-current" />
              ))
            ) : (
              <g mask="url(#cookie-bites)">
                <circle cx={50} cy={50} r={46} className="fill-current" />
                {chips.map(([x, y, r]) => (
                  <circle
                    key={`${x},${y}`}
                    cx={x}
                    cy={y}
                    r={r}
                    className="fill-background/60"
                  />
                ))}
              </g>
            )}
          </svg>
        </Button>
        <span aria-hidden="true">4</span>
      </div>
      <p aria-live="polite" className="text-sm text-muted">
        {remarks[eaten]}
      </p>
    </div>
  );
}
