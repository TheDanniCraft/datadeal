"use client";

import { useEffect, useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const steps = [
  ["Deleting your cookies", "done"],
  ["Deleting your history", "done"],
  ["Hiding your IP address", "failed: websites need it to answer you"],
  ["Removing your fingerprint", "failed: every browser has one"],
  ["Thinking about it", "done"],
  ["Uninstalling your browser", "done"],
] as const;

/** A joke with a point: the only fully private browser is none at all. */
export function GetPrivate() {
  /** Undefined before the press, then the number of finished steps. */
  const [finished, setFinished] = useState<number>();
  const running = finished !== undefined && finished < steps.length;
  const gone = finished === steps.length;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setFinished(finished + 1), 900);
    return () => clearTimeout(timer);
  }, [running, finished]);

  return (
    <TryIt
      title="Complete privacy in one click"
      intro="Works against every tracker in the world. No subscription, no sign-up. There may be side effects."
    >
      <div className="relative grid min-h-96 place-items-center overflow-hidden rounded-2xl border border-border bg-linear-to-br from-accent/25 to-success/20 p-4 sm:p-6">
        {gone && (
          <div className="grid max-w-sm justify-items-center gap-3 text-center">
            <p className="text-2xl! font-semibold tracking-tight">
              Congratulations, you are private.
            </p>
            <p>
              No cookies, no fingerprint, no IP address on anybody’s server. No
              cat videos either.
            </p>
          </div>
        )}
        <div
          aria-hidden={gone}
          inert={gone}
          className={`w-full max-w-md overflow-hidden rounded-xl border border-border bg-surface shadow-lg transition duration-700 motion-reduce:transition-none ${gone ? "absolute scale-0 rotate-12 opacity-0" : ""}`}
        >
          <div className="flex items-center gap-1.5 border-b border-separator px-4 py-3">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="size-2.5 rounded-full bg-foreground/20"
              />
            ))}
            <span className="ms-2 flex-1 truncate rounded-full bg-foreground/10 px-3 py-0.5 text-xs text-muted">
              your-browser.example
            </span>
          </div>
          <div className="grid min-h-64 content-center gap-4 p-5">
            {finished === undefined ? (
              <Button
                size="lg"
                className="justify-self-center"
                onPress={() => setFinished(0)}
              >
                Get private
              </Button>
            ) : (
              <ul className="mt-0! grid list-none! gap-2 pl-0! [&>li]:mt-0!">
                {steps.slice(0, finished + 1).map(([name, result], index) => (
                  <li key={name} className="text-sm">
                    <span className="font-medium">{name}</span>{" "}
                    <span
                      className={
                        index === finished
                          ? "text-muted"
                          : result === "done"
                            ? "text-success"
                            : "text-danger"
                      }
                    >
                      {index === finished ? "…" : result}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <p aria-live="polite" className="min-h-12 flex-1 basis-64 text-muted">
          {gone
            ? "Don’t worry, it only happened in this picture. Your real browser is still there, and so is everything it gives away."
            : ""}
        </p>
        {gone && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => setFinished(undefined)}
          >
            Reinstall the internet
          </Button>
        )}
      </div>
    </TryIt>
  );
}
