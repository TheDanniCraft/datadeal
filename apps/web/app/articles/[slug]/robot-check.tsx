"use client";

import { useRef, useState } from "react";
import { Button, Spinner } from "@heroui/react";
import { proofOfWork } from "./proof-of-work";
import { Findings, TryIt } from "./try-it";

type Result = {
  tries: number;
  ms: number;
  moves: number;
  seconds: number;
  trusted: boolean;
};

/** A bot check that runs in this page only and shows what it noticed. */
export function RobotCheck() {
  const [state, setState] = useState<"idle" | "checking" | Result>("idle");
  const moves = useRef(0);
  const firstSeen = useRef<number>(undefined);

  async function check() {
    const seconds =
      (performance.now() - (firstSeen.current ?? performance.now())) / 1000;
    setState("checking");
    const solved = await proofOfWork(12);
    setState({
      ...solved,
      seconds,
      moves: moves.current,
      trusted: !navigator.webdriver,
    });
  }
  const result = typeof state === "object" ? state : undefined;
  return (
    <TryIt
      title="Are you a robot?"
      intro="A small bot check that runs only in your browser. Nothing is sent or stored."
    >
      <div
        className="grid gap-5"
        onPointerMove={() => {
          moves.current++;
          firstSeen.current ??= performance.now();
        }}
      >
        <Button
          variant="secondary"
          className="justify-self-start"
          isDisabled={state === "checking"}
          onPress={check}
        >
          {state === "checking" && <Spinner size="sm" color="current" />}
          {state === "checking"
            ? "Checking…"
            : result
              ? "Check again"
              : "I’m not a robot"}
        </Button>
        <div aria-live="polite">
          {result && (
            <div className="grid gap-4">
              <p className="text-lg font-semibold">
                {result.trusted
                  ? "You look human to me."
                  : "Your browser says it is being controlled by a program."}
              </p>
              <Findings
                rows={[
                  [
                    "Puzzle your computer solved",
                    `${result.tries.toLocaleString("en")} tries in ${result.ms.toLocaleString("en")} ms`,
                  ],
                  [
                    "Pointer movements before the click",
                    result.moves ? String(result.moves) : "None",
                  ],
                  [
                    "Time you took to click",
                    result.moves
                      ? `${result.seconds.toFixed(1)} seconds`
                      : "Not measured",
                  ],
                  ["Browser reports automation", result.trusted ? "No" : "Yes"],
                ]}
              />
              <p className="text-sm text-muted">
                The puzzle needs no knowledge about you. It only makes each
                visit cost a little computing time: nothing for one person, a
                lot for a bot with a million visits. The other three rows are
                about how you behave, and real checks collect far more of them.
              </p>
            </div>
          )}
        </div>
      </div>
    </TryIt>
  );
}
