"use client";

import { Button } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { textLink } from "../lib/link-style";
import { statusPageUrl } from "../lib/service-status";

/** What a visitor sees when a page fails: whose fault it is, and a way on. */
export function ErrorMessage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // Next gives server errors a code that also stands in the server's log.
  const code =
    error instanceof Error && "digest" in error ? String(error.digest) : "";
  return (
    <div className="mx-auto grid max-w-2xl justify-items-center gap-8 py-16 text-center md:py-24">
      <svg
        viewBox="0 0 140 100"
        aria-hidden="true"
        className="h-32 text-warning md:h-44"
      >
        {/* A cookie, broken in two. */}
        <g transform="rotate(-9 50 50)">
          <path
            d="M62 5A46 46 0 1 0 58 95l-8-17 12-13-13-16 13-15-9-13Z"
            className="fill-current"
          />
          <g className="fill-background/60">
            <circle cx={34} cy={30} r={5} />
            <circle cx={27} cy={57} r={6} />
            <circle cx={42} cy={76} r={4} />
          </g>
        </g>
        <g transform="translate(14 0) rotate(11 90 50)">
          <path
            d="M70 5A46 46 0 0 1 66 95l-8-17 12-13-13-16 13-15-9-13Z"
            className="fill-current"
          />
          <g className="fill-background/60">
            <circle cx={84} cy={32} r={5} />
            <circle cx={92} cy={56} r={6} />
            <circle cx={77} cy={74} r={4} />
          </g>
        </g>
        <g className="fill-current">
          <circle cx={66} cy={93} r={2.5} />
          <circle cx={76} cy={97} r={2} />
        </g>
      </svg>
      <div className="grid gap-4">
        <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance md:text-5xl">
          Something broke, and it wasn’t you
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          We couldn’t load this page. Often it works on the second try. If it
          doesn’t, our{" "}
          <a className={textLink} href={statusPageUrl}>
            status page
          </a>{" "}
          shows whether we already know about it.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onPress={retry}>Try again</Button>
        {/* A full page load, in case the app itself is what broke. */}
        <a className={buttonVariants({ variant: "secondary" })} href="/">
          Go to the start page
        </a>
      </div>
      {code && <p className="text-sm text-muted">Error code: {code}</p>}
    </div>
  );
}
