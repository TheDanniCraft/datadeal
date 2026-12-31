"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { CaptchaBox, useReplay, type Verdict, WatchBot } from "./captcha-box";

const step = 45;
/** Degrees between two directions given in eighths of a turn. */
export const apart = (a: number, b: number) => {
  const degrees = Math.abs((a - b) * step) % 360;
  return Math.min(degrees, 360 - degrees);
};
/** Where the hand points and where the fish starts, in eighths of a turn. */
const rounds = [
  { hand: 7, fish: 2 },
  { hand: 3, fish: 0 },
  { hand: 6, fish: 3 },
  { hand: 1, fish: 5 },
  { hand: 4, fish: 7 },
];

export function Hand({ eighths }: { eighths: number }) {
  return (
    <svg
      viewBox="0 0 160 160"
      role="img"
      aria-label="A hand pointing in one direction"
      className="w-full rounded-xl"
    >
      <rect width={160} height={160} fill="#dfe6ee" />
      <g transform={`rotate(${eighths * step} 80 80)`}>
        <path d="M24 60h30v42H24z" fill="#5b5bd6" />
        <path
          d="M54 62h28l8-4h44a9 9 0 0 1 0 18h-28a9 9 0 0 1-2 15 9 9 0 0 1-8 11H68q-8 0-14-5Z"
          fill="#f0b98d"
          stroke="#2a2f45"
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <path
          d="M84 76h22M84 90h18"
          stroke="#2a2f45"
          strokeWidth={4}
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function Fish({ eighths }: { eighths: number }) {
  return (
    <svg
      viewBox="0 0 160 160"
      role="img"
      aria-label="A fish you can turn"
      className="w-full rounded-xl"
    >
      <rect width={160} height={160} fill="#2f6f9f" />
      <path
        d="M12 128q10-8 20 0t20 0M96 24q10-8 20 0t20 0"
        fill="none"
        stroke="#fff"
        strokeWidth={4}
        strokeLinecap="round"
        opacity={0.3}
      />
      <g
        style={{
          transform: `rotate(${eighths * step}deg)`,
          transformOrigin: "80px 80px",
        }}
        className="transition-transform duration-200 motion-reduce:transition-none"
      >
        <path d="m52 80-30-24q8 24 0 48Z" fill="#e8743b" />
        <path d="M74 54q12-16 28-12l-4 18Z" fill="#e8743b" />
        <path
          d="M42 80q22-32 56-30 28 4 40 30-12 26-40 30-34 2-56-30Z"
          fill="#f5a34d"
        />
        <path
          d="M100 52q-12 28 0 56M80 54q-10 26 0 52"
          fill="none"
          stroke="#fff"
          strokeWidth={7}
        />
        <circle cx={118} cy={72} r={6} fill="#fff" />
        <circle cx={119} cy={72} r={3.5} fill="#2a2f45" />
      </g>
    </svg>
  );
}

/** The kind with two arrow buttons: turn one picture until it matches. */
export function ArrowCaptcha() {
  const { playing, play } = useReplay();
  const [round, setRound] = useState(0);
  const { hand, fish: first } = rounds[round % rounds.length];
  const [fish, setFish] = useState(first);
  const [verdict, setVerdict] = useState<Verdict>("open");
  /** What the bot measured about the current picture. */
  const [measured, setMeasured] = useState<number>();

  const turn = (by: number) => {
    setFish(fish + by);
    setVerdict("open");
    setMeasured(undefined);
  };
  const difference = (eighths: number) => apart(eighths, hand);
  const watch = () => {
    // It goes one way round and compares the two pictures after every step.
    const away = (((hand - fish) % 8) + 8) % 8;
    setVerdict("open");
    setMeasured(difference(fish));
    void play([
      ...Array.from(
        { length: away },
        (_, index) =>
          [
            520,
            () => {
              setFish(fish + index + 1);
              setMeasured(difference(fish + index + 1));
            },
          ] as const,
      ),
      [500, () => setVerdict("bot")],
    ]);
  };

  return (
    <CaptchaBox
      title="Match the direction"
      intro="Use the arrows to turn the fish until it swims where the hand points."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={() => {
              const next = round + 1;
              setRound(next);
              setFish(rounds[next % rounds.length].fish);
              setVerdict("open");
              setMeasured(undefined);
            }}
          >
            New picture
          </Button>
          <WatchBot isDisabled={playing} onPress={watch} />
          <Button
            size="sm"
            isDisabled={playing}
            onPress={() => {
              setMeasured(undefined);
              setVerdict(difference(fish) === 0 ? "passed" : "failed");
            }}
          >
            Submit
          </Button>
        </>
      }
      note={
        verdict === "passed"
          ? "Right. Real ones often want several of these in a row."
          : verdict === "failed"
            ? "Not quite the same direction."
            : verdict === "bot"
              ? "It doesn’t know what a fish is. It turns, measures, and stops when the difference is zero."
              : undefined
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Hand eighths={hand} />
        <Fish eighths={fish} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button
          isIconOnly
          variant="tertiary"
          aria-label="Turn left"
          isDisabled={playing}
          onPress={() => turn(-1)}
        >
          <Arrow className="rotate-180" />
        </Button>
        <span className="text-sm text-muted tabular-nums">
          {measured === undefined
            ? "Turn the fish"
            : `Difference: ${measured}°`}
        </span>
        <Button
          isIconOnly
          variant="tertiary"
          aria-label="Turn right"
          isDisabled={playing}
          onPress={() => turn(1)}
        >
          <Arrow />
        </Button>
      </div>
    </CaptchaBox>
  );
}

export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`size-5 fill-none stroke-current ${className}`}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  );
}
