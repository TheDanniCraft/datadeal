"use client";

import { useEffect, useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const trackers = [
  "Ad auction",
  "Tracking pixel",
  "Fingerprint script",
  "Data broker",
  "Mouse recorder",
  "Ad cookie",
];
const useful = ["Pictures", "Basket", "Sign-in", "Video", "Menu", "Search"];

/** How long a request waits before it goes through, and how often one comes. */
const patience = 1900;
const pace = 850;
const count = 24;
const length = count * pace + patience;

type Request = { at: number; cell: number; name: string; tracker: boolean };

const pick = <T,>(from: readonly T[]) =>
  from[Math.floor(Math.random() * from.length)]!;

/** A new round: two of three requests are trackers, never two in one cell. */
function newRound(): Request[] {
  const round: Request[] = [];
  for (let index = 0; index < count; index++) {
    const recent = round.slice(-3);
    const tracker = Math.random() < 0.62;
    round.push({
      at: index * pace,
      tracker,
      cell: pick(
        [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((cell) =>
          recent.every((request) => request.cell !== cell),
        ),
      ),
      name: pick(
        (tracker ? trackers : useful).filter((name) =>
          recent.every((request) => request.name !== name),
        ),
      ),
    });
  }
  return round;
}

function verdict(through: number, broken: number) {
  if (!through && !broken)
    return "Perfect. You could work as a content blocker.";
  if (broken > 3)
    return "Very private. Sadly, the page no longer works. That is what happens when a blocker is too strict.";
  if (through > 6)
    return "The page works nicely, and half the advertising industry knows that you were here.";
  return "Not bad. Now imagine doing this on every page you open.";
}

/** The reader is the content blocker: tap trackers, let the page through. */
export function TrackerGame() {
  const [round, setRound] = useState<Request[]>([]);
  const [time, setTime] = useState(0);
  const [tapped, setTapped] = useState<number[]>([]);
  const playing = round.length > 0 && time < length;
  const over = round.length > 0 && !playing;

  useEffect(() => {
    if (!playing) return;
    const started = Date.now() - time;
    const timer = setInterval(
      () => setTime(Math.min(length, Date.now() - started)),
      100,
    );
    return () => clearInterval(timer);
    // The clock only starts anew with a round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, round]);

  const blocked = tapped.filter((index) => round[index]?.tracker).length;
  const broken = tapped.length - blocked;
  const through = round.filter(
    ({ at, tracker }, index) =>
      tracker && time >= at + patience && !tapped.includes(index),
  ).length;
  const start = () => {
    setRound(newRound());
    setTapped([]);
    setTime(0);
  };

  return (
    <TryIt
      title="Be the ad blocker"
      intro="A page is loading. Tap the trackers before they get through, but leave alone what the page needs."
    >
      <dl className="grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["Blocked", blocked, "text-success"],
            ["Got through", through, "text-danger"],
            ["Broken", broken, "text-warning"],
          ] as const
        ).map(([name, value, tone]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className={`text-2xl font-semibold tabular-nums ${tone}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => {
          const index = round.findIndex(
            (request) =>
              request.cell === cell &&
              time >= request.at &&
              time < request.at + patience,
          );
          const request = playing ? round[index] : undefined;
          const hit = request && tapped.includes(index);
          return (
            <Button
              key={cell}
              variant="tertiary"
              aria-label={request ? request.name : `Free space ${cell + 1}`}
              className={`h-20 w-full min-w-0 touch-manipulation rounded-xl border px-1 text-center text-sm whitespace-normal sm:h-24 ${
                !request
                  ? "border-dashed border-border bg-transparent"
                  : !hit
                    ? "border-border bg-background font-semibold shadow-sm"
                    : request.tracker
                      ? "border-success bg-success/15 text-success"
                      : "border-warning bg-warning/15 text-warning"
              }`}
              onPressStart={() => {
                if (request && !hit) setTapped((before) => [...before, index]);
              }}
            >
              {request
                ? hit
                  ? request.tracker
                    ? "Blocked"
                    : "Oops, needed"
                  : request.name
                : ""}
            </Button>
          );
        })}
      </div>
      <div className="flex min-h-12 flex-wrap items-center gap-4">
        {!playing && (
          <Button onPress={start}>
            {over ? "Play again" : "Load the page"}
          </Button>
        )}
        <p aria-live="polite" className="flex-1 basis-56 text-muted">
          {over
            ? verdict(through, broken)
            : playing
              ? "Loading …"
              : "It takes about 20 seconds."}
        </p>
      </div>
    </TryIt>
  );
}
