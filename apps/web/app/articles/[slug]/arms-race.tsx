"use client";

import { useEffect, useId, useState } from "react";
import { Button, Label, Meter } from "@heroui/react";
import { things, type Thing } from "./captcha-pictures";
import { WobblyLetters } from "./captchas";
import { TryIt } from "./try-it";

/** A tile shows one thing, or the left half of one and the right of another. */
type Tile = readonly [left: Thing, right?: Thing, turn?: number];

/** The challenges, in the order somebody gets desperate. */
const ideas: readonly {
  task: string;
  tiles?: readonly Tile[];
  /** Out of 100 people, how many still get through. */
  people: number;
  /** How strongly the pictures are bent. */
  bent?: number;
}[] = [
  { task: "Type the letters you see", people: 98 },
  {
    task: "Select all squares with a bus",
    tiles: [["bus"], ["tree"], ["bicycle"], ["bus"], ["light"], ["boat"]],
    people: 95,
  },
  {
    task: "Select everything with wheels",
    tiles: [["boat"], ["bus"], ["hydrant"], ["bicycle"], ["tree"], ["bus"]],
    people: 90,
  },
  {
    task: "Click the thing that is upside down",
    tiles: [
      ["bus", undefined, 20],
      ["tree", undefined, 160],
      ["boat", undefined, -30],
      ["hydrant", undefined, 25],
      ["bicycle", undefined, -20],
      ["light", undefined, 40],
    ],
    people: 82,
    bent: 6,
  },
  {
    task: "Select everything that is half tree, half bus",
    tiles: [
      ["tree", "bus"],
      ["boat", "tree"],
      ["bus", "tree"],
      ["hydrant", "bus"],
      ["tree", "bus", 90],
      ["light", "tree"],
    ],
    people: 71,
    bent: 9,
  },
  {
    task: "Click every boatycle",
    tiles: [
      ["boat", "bicycle"],
      ["bicycle", "bus", 15],
      ["bicycle", "boat", -40],
      ["boat", "hydrant"],
      ["light", "bicycle", 60],
      ["boat", "bicycle", 200],
    ],
    people: 54,
    bent: 16,
  },
  {
    task: "Select the one that would rather be somewhere else",
    tiles: [
      ["hydrant", "boat", 170],
      ["light", "bus", -60],
      ["bicycle", "tree", 110],
      ["bus", "boat", 35],
      ["tree", "hydrant", -120],
      ["boat", "light", 75],
    ],
    people: 23,
    bent: 30,
  },
];

function OddTile({ tile, bent = 0 }: { tile: Tile; bent?: number }) {
  const id = useId();
  const [left, right, turn = 0] = tile;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="w-full rounded-lg">
      <filter id={id + "bend"} x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence
          baseFrequency="0.03"
          numOctaves="2"
          seed={left.length * 7 + turn}
        />
        <feDisplacementMap in="SourceGraphic" scale={bent} />
      </filter>
      <clipPath id={id + "left"}>
        <rect width={right ? 50 : 100} height={100} />
      </clipPath>
      <clipPath id={id + "right"}>
        <rect x={50} width={50} height={100} />
      </clipPath>
      <rect width={100} height={100} fill={bent > 12 ? "#e8dcfa" : "#cfe0fb"} />
      <g filter={`url(#${id}bend)`}>
        <path d="M0 78q50-12 100 0v22H0Z" fill="#9aa5b8" opacity={0.6} />
        <g transform={`rotate(${turn} 50 50)`}>
          <g clipPath={`url(#${id}left)`}>{things[left].picture}</g>
          {right && (
            <g clipPath={`url(#${id}right)`}>{things[right].picture}</g>
          )}
        </g>
      </g>
    </svg>
  );
}

/** A small game: bots learn every challenge, and each new one is odder. */
export function ArmsRace() {
  const [idea, setIdea] = useState(0);
  /** Bots that get through, out of 100. */
  const [bots, setBots] = useState(4);
  const [running, setRunning] = useState(false);
  const { task, tiles, people, bent } = ideas[idea];
  const last = idea === ideas.length - 1;
  const learned = bots >= 97;

  useEffect(() => {
    if (!running || learned) return;
    // Every challenge is learned faster than the one before.
    const timer = setInterval(
      () => setBots((now) => Math.min(97, now + 1.4 + idea * 0.5)),
      80,
    );
    return () => clearInterval(timer);
  }, [running, learned, idea]);

  return (
    <TryIt
      title="Keep the bots out"
      intro="You run a website now. Bots learn every captcha sooner or later. Swap it before they do."
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid content-start gap-3 rounded-2xl border border-border bg-background p-4 shadow-lg sm:min-h-72">
          <p aria-live="polite" className="font-medium text-balance">
            {task}
          </p>
          {tiles ? (
            <div className="grid grid-cols-3 gap-1.5">
              {tiles.map((tile, index) => (
                <OddTile key={`${idea}-${index}`} tile={tile} bent={bent} />
              ))}
            </div>
          ) : (
            <WobblyLetters word="KVRTP" distortion={14} />
          )}
        </div>
        <div className="grid content-start gap-5">
          <Meter
            value={bots}
            valueLabel={`${Math.round(bots)} of 100`}
            color={bots > 60 ? "danger" : bots > 30 ? "warning" : "success"}
          >
            <Label>Bots that get in</Label>
            <Meter.Output className="tabular-nums" />
            <Meter.Track>
              <Meter.Fill />
            </Meter.Track>
          </Meter>
          <Meter
            value={people}
            valueLabel={`${people} of 100`}
            color={people > 80 ? "success" : people > 60 ? "warning" : "danger"}
          >
            <Label>People who get in</Label>
            <Meter.Output className="tabular-nums" />
            <Meter.Track>
              <Meter.Fill className="transition-[width] duration-500" />
            </Meter.Track>
          </Meter>
          {!running ? (
            <Button className="w-full" onPress={() => setRunning(true)}>
              Open the website
            </Button>
          ) : last ? (
            <div className="grid gap-3">
              <p className="text-pretty">
                That was your last idea. You now lock out more people than bots.
                Welcome to the fever dream.
              </p>
              <Button
                variant="tertiary"
                onPress={() => {
                  setIdea(0);
                  setBots(4);
                }}
              >
                Start over
              </Button>
            </div>
          ) : (
            <div className="grid gap-3">
              <Button
                className="w-full"
                onPress={() => {
                  setIdea(idea + 1);
                  setBots(4);
                }}
              >
                Swap the captcha
              </Button>
              <p className="text-sm! text-muted">
                {learned
                  ? "They have learned it. You need something new."
                  : `Captcha number ${idea + 1}`}
              </p>
            </div>
          )}
        </div>
      </div>
      <p className="text-sm! text-muted">
        A toy, not a measurement: the figures are made up.
      </p>
    </TryIt>
  );
}
