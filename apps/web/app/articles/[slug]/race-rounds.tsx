"use client";

import { useId, useState } from "react";
import { Button, Input, Slider } from "@heroui/react";
import { Arrow, Fish, Hand, apart } from "./arrow-captcha";
import {
  PuzzlePicture,
  ThingTile,
  things,
  type Thing,
} from "./captcha-pictures";
import {
  DiceTable,
  OrderList,
  OrderPicture,
  PictureTile,
  WobblyLetters,
  randomLetters,
} from "./captchas";

export type Kind =
  "letters" | "pictures" | "slider" | "order" | "dice" | "arrow";
export type Round =
  | { kind: "letters"; word: string }
  | { kind: "pictures"; wanted: Thing; tiles: readonly Thing[] }
  | { kind: "slider"; gap: number }
  | {
      kind: "order";
      turn: number;
      placed: readonly Thing[];
      wanted: readonly Thing[];
    }
  | { kind: "dice"; turn: number; dice: readonly number[] }
  | { kind: "arrow"; hand: number; fish: number };

const pick = <T,>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)];

const some = (list: readonly Thing[], count: number) =>
  [...list].sort(() => Math.random() - 0.5).slice(0, count);
const eighth = () => Math.floor(Math.random() * 8);

export function newRound(kind: Kind): Round {
  const turn = Math.floor(Math.random() * 50);
  if (kind === "letters") return { kind, word: randomLetters(4) };
  if (kind === "slider")
    return { kind, gap: 110 + Math.floor(Math.random() * 140) };
  if (kind === "dice")
    return {
      kind,
      turn,
      dice: Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 6)),
    };
  if (kind === "arrow") {
    const hand = eighth();
    return { kind, hand, fish: hand + 2 + Math.floor(Math.random() * 5) };
  }
  const all = Object.keys(things) as Thing[];
  if (kind === "order") {
    const placed = some(all, 5);
    return { kind, turn, placed, wanted: some(placed, 3) };
  }
  const wanted = pick(all);
  const others = all.filter((thing) => thing !== wanted);
  const tiles = Array.from({ length: 9 }, () =>
    Math.random() < 0.38 ? wanted : pick(others),
  );
  // At least one to find.
  if (!tiles.includes(wanted)) tiles[Math.floor(Math.random() * 9)] = wanted;
  return { kind, wanted, tiles };
}

function LettersRound({
  word,
  onSolved,
}: {
  word: string;
  onSolved: () => void;
}) {
  const [typed, setTyped] = useState("");
  return (
    <>
      <WobblyLetters word={word} distortion={16} />
      <Input
        // The race goes on without reaching for the mouse.
        autoFocus
        aria-label="The letters you see"
        placeholder="Type the letters"
        autoComplete="off"
        spellCheck={false}
        maxLength={word.length}
        className="w-full text-center tracking-[0.3em] uppercase placeholder:tracking-normal placeholder:normal-case"
        value={typed}
        onChange={(event) => {
          const value = event.target.value.toUpperCase();
          setTyped(value);
          if (value === word) onSolved();
        }}
      />
      <p className="text-sm! font-medium text-danger">
        {typed.length === word.length ? "Not quite. Look again." : " "}
      </p>
    </>
  );
}

function PicturesRound({
  wanted,
  tiles,
  onSolved,
}: {
  wanted: Thing;
  tiles: readonly Thing[];
  onSolved: () => void;
}) {
  const [picked, setPicked] = useState<readonly number[]>([]);
  const [wrong, setWrong] = useState(false);
  return (
    <>
      <p>
        Select all squares with <strong>{things[wanted].name}</strong>
      </p>
      <div className="grid grid-cols-3 gap-1">
        {tiles.map((thing, tile) => (
          <PictureTile
            key={tile}
            label={`Square ${tile + 1}`}
            picked={picked.includes(tile)}
            onChange={() => {
              setWrong(false);
              setPicked(
                picked.includes(tile)
                  ? picked.filter((other) => other !== tile)
                  : [...picked, tile],
              );
            }}
          >
            <ThingTile thing={thing} variant={tile * 3 + wanted.length} />
          </PictureTile>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm! font-medium text-danger">
          {wrong ? "Not all of them, or one too many." : ""}
        </p>
        <Button
          onPress={() =>
            tiles.every(
              (thing, tile) => (thing === wanted) === picked.includes(tile),
            )
              ? onSolved()
              : setWrong(true)
          }
        >
          Verify
        </Button>
      </div>
    </>
  );
}

function SliderRound({ gap, onSolved }: { gap: number; onSolved: () => void }) {
  const id = useId();
  const [position, setPosition] = useState(8);
  return (
    <>
      <PuzzlePicture id={id} gap={gap} position={position} />
      <Slider
        aria-label="Position of the piece"
        value={position}
        minValue={8}
        maxValue={260}
        onChange={(value) => setPosition(Number(value))}
        onChangeEnd={(value) =>
          Math.abs(Number(value) - gap) <= 4 && onSolved()
        }
      >
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
    </>
  );
}

function OrderRound({
  round,
  onSolved,
}: {
  round: Extract<Round, { kind: "order" }>;
  onSolved: () => void;
}) {
  const [clicked, setClicked] = useState<readonly Thing[]>([]);
  const [wrong, setWrong] = useState(false);
  return (
    <>
      <p>Click them in this order</p>
      <OrderList wanted={round.wanted} />
      <OrderPicture
        placed={round.placed}
        clicked={clicked}
        turn={round.turn}
        onClick={(thing) => {
          const right = round.wanted[clicked.length] === thing;
          setWrong(!right);
          setClicked(right ? [...clicked, thing] : []);
          if (right && clicked.length === round.wanted.length - 1) onSolved();
        }}
      />
      <p className="text-sm! font-medium text-danger">
        {wrong ? "Wrong one. From the start, please." : "\u00a0"}
      </p>
    </>
  );
}

function DiceRound({
  round,
  onSolved,
}: {
  round: Extract<Round, { kind: "dice" }>;
  onSolved: () => void;
}) {
  const [typed, setTyped] = useState("");
  const answer = String(round.dice.reduce((sum, value) => sum + value, 0));
  return (
    <>
      <p>How many dots are there on all five dice together?</p>
      <DiceTable dice={round.dice} turn={round.turn} />
      <Input
        autoFocus
        aria-label="Sum of the dice"
        placeholder="Type the sum"
        inputMode="numeric"
        autoComplete="off"
        maxLength={2}
        className="w-full text-center"
        value={typed}
        onChange={(event) => {
          const value = event.target.value.replace(/\D/g, "");
          setTyped(value);
          if (value === answer) onSolved();
        }}
      />
      <p className="text-sm! font-medium text-danger">
        {typed.length === 2 ? "Not quite. Count again." : "\u00a0"}
      </p>
    </>
  );
}

function ArrowRound({
  round,
  onSolved,
}: {
  round: Extract<Round, { kind: "arrow" }>;
  onSolved: () => void;
}) {
  const [fish, setFish] = useState(round.fish);
  const [wrong, setWrong] = useState(false);
  const turn = (by: number) => {
    setFish(fish + by);
    setWrong(false);
  };
  return (
    <>
      <p>Turn the fish until it swims where the hand points</p>
      <div className="grid grid-cols-2 gap-3">
        <Hand eighths={round.hand} />
        <Fish eighths={fish} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button
          isIconOnly
          variant="tertiary"
          aria-label="Turn left"
          onPress={() => turn(-1)}
        >
          <Arrow className="rotate-180" />
        </Button>
        <Button
          onPress={() =>
            apart(fish, round.hand) === 0 ? onSolved() : setWrong(true)
          }
        >
          Submit
        </Button>
        <Button
          isIconOnly
          variant="tertiary"
          aria-label="Turn right"
          onPress={() => turn(1)}
        >
          <Arrow />
        </Button>
      </div>
      <p className="text-center text-sm! font-medium text-danger">
        {wrong ? "Not quite the same direction." : "\u00a0"}
      </p>
    </>
  );
}

/** One captcha of the race, for the reader to solve. */
export function PlayRound({
  round,
  onSolved,
}: {
  round: Round;
  onSolved: () => void;
}) {
  switch (round.kind) {
    case "letters":
      return <LettersRound word={round.word} onSolved={onSolved} />;
    case "pictures":
      return (
        <PicturesRound
          wanted={round.wanted}
          tiles={round.tiles}
          onSolved={onSolved}
        />
      );
    case "slider":
      return <SliderRound gap={round.gap} onSolved={onSolved} />;
    case "order":
      return <OrderRound round={round} onSolved={onSolved} />;
    case "dice":
      return <DiceRound round={round} onSolved={onSolved} />;
    case "arrow":
      return <ArrowRound round={round} onSolved={onSolved} />;
  }
}

/** What the bot is doing right now, on the same captcha the reader gets. */
export function BotScreen({ round, share }: { round: Round; share: number }) {
  const id = useId();
  if (round.kind === "letters")
    return (
      <WobblyLetters
        word={round.word}
        distortion={16}
        read={Math.ceil(share * round.word.length)}
      />
    );
  if (round.kind === "slider")
    return (
      <PuzzlePicture
        id={id}
        gap={round.gap}
        position={8 + share * (round.gap - 8)}
      />
    );
  if (round.kind === "dice")
    return <DiceTable dice={round.dice} turn={round.turn} />;
  if (round.kind === "order")
    return (
      <div className="grid gap-2 [&_button]:size-8! [&_button]:min-w-8! [&_button]:p-1!">
        <OrderPicture placed={round.placed} clicked={[]} turn={round.turn} />
      </div>
    );
  if (round.kind === "arrow")
    return (
      <div className="grid grid-cols-2 gap-1">
        <Hand eighths={round.hand} />
        <Fish eighths={round.fish} />
      </div>
    );
  const seen = Math.floor(share * 10);
  return (
    <div className="grid grid-cols-3 gap-0.5">
      {round.tiles.map((thing, tile) => (
        <span
          key={tile}
          className={`relative aspect-square overflow-hidden rounded-sm ${
            tile === seen
              ? "outline-2 outline-danger"
              : tile < seen && thing !== round.wanted
                ? "opacity-40"
                : ""
          }`}
        >
          <ThingTile thing={thing} variant={tile * 3 + round.wanted.length} />
          {tile < seen && thing === round.wanted && (
            <span className="absolute inset-0 border-4 border-danger" />
          )}
        </span>
      ))}
    </div>
  );
}
