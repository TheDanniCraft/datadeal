"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { TryIt } from "./try-it";

/**
 * Speeds from Cap's documentation, in millions of tries per second:
 * a Ryzen 3700X with 16 threads against an RTX 5060 Ti.
 */
const methods = {
  sha: { name: "SHA-256", computer: 41, card: 6150 },
  hashwx: { name: "HashWX", computer: 2.8, card: 5.8 },
} as const;
type Method = keyof typeof methods;

const seconds = 3;
const blocks = ["0 – 65,535", "65,536 – 131,071", "131,072 – 196,607"];
/** The steps of three made-up small programs, as shapes and lengths. */
const programs = [
  [5, 3, 7, 4],
  [3, 7, 2, 6],
  [6, 2, 4, 7],
];
const tones = ["bg-accent", "bg-success", "bg-warning"];

/** Shows why a graphics card helps with one method and hardly with the other. */
export function HashCompare() {
  const [method, setMethod] = useState<Method>("sha");
  /** How much of the computer's one puzzle is done, from 0 to 1. */
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  const { name, computer, card } = methods[method];
  const lead = Math.round(card / computer);
  const solved = Math.floor(done * lead);

  const start = async () => {
    const mine = ++run.current;
    const began = performance.now();
    setRunning(true);
    for (let share = 0; share < 1;) {
      await new Promise(requestAnimationFrame);
      if (run.current !== mine) return;
      share = Math.min(1, (performance.now() - began) / (seconds * 1000));
      setDone(share);
    }
    setRunning(false);
  };

  return (
    <TryIt
      title="Give the bot a graphics card"
      intro="Your computer solves one puzzle. How many does the bot’s graphics card manage in the same time? The fewer, the better the method. Try both."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleButtonGroup
          aria-label="Method"
          selectionMode="single"
          disallowEmptySelection
          size="sm"
          selectedKeys={[method]}
          onSelectionChange={(keys) => {
            run.current++;
            setMethod(keys.has("sha") ? "sha" : "hashwx");
            setDone(0);
            setRunning(false);
          }}
        >
          <ToggleButton id="sha">SHA-256</ToggleButton>
          <ToggleButton id="hashwx">
            <ToggleButtonGroup.Separator />
            HashWX
          </ToggleButton>
        </ToggleButtonGroup>
        <Button size="sm" isDisabled={running} onPress={start}>
          {done === 1 ? "Again" : "Start"}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <div className="grid content-start gap-3 rounded-2xl border border-border bg-background p-4">
          <p className="text-sm! font-medium">Your computer</p>
          <Puzzle share={done} className="bg-success" />
          <p className="text-sm! text-muted tabular-nums">
            {done === 1 ? "1 solved" : "0 solved"}
          </p>
        </div>
        <div className="grid content-start gap-3 rounded-2xl border border-border bg-background p-4">
          <p className="text-sm! font-medium">The bot’s graphics card</p>
          <div className="flex flex-wrap gap-1 sm:min-h-24">
            {Array.from({ length: lead }, (_, index) => (
              <Puzzle
                key={index}
                share={Math.min(1, Math.max(0, done * lead - index))}
                className="bg-danger"
              />
            ))}
          </div>
          <p className="text-sm! text-muted tabular-nums">{solved} solved</p>
        </div>
      </div>
      <div className="grid gap-3">
        <p className="text-sm! font-medium">
          {method === "sha"
            ? "SHA-256: the same program for every number"
            : "HashWX: a new program for every 65,536 numbers"}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {blocks.map((block, index) => {
            const which = method === "sha" ? 0 : index;
            return (
              <div
                key={block}
                className="grid gap-2 rounded-xl border border-border bg-background p-3"
              >
                <div aria-hidden="true" className="grid gap-1">
                  {programs[which].map((length, line) => (
                    <span
                      key={line}
                      style={{ width: `${length * 12}%` }}
                      className={`h-1.5 rounded-full transition-all duration-300 ${tones[which]}`}
                    />
                  ))}
                </div>
                <span className="text-xs text-muted tabular-nums">{block}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p aria-live="polite" className="text-muted">
        {done === 1 &&
          (method === "sha"
            ? `The bot solved about ${lead} while you solved one. A graphics card can run the same program thousands of times at once. Now try HashWX.`
            : `The bot solved only ${lead}, with the same graphics card. ${name} keeps changing the program. Your processor copes well with that, a graphics card doesn’t.`)}
      </p>
    </TryIt>
  );
}

/** One puzzle that fills up while it is being solved. */
function Puzzle({ share, className }: { share: number; className: string }) {
  return (
    <span
      aria-hidden="true"
      className="relative size-3 overflow-hidden rounded-xs bg-foreground/10"
    >
      <span
        style={{ height: `${share * 100}%` }}
        className={`absolute inset-x-0 bottom-0 ${className}`}
      />
    </span>
  );
}
