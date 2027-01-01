"use client";

import { useState, type ReactNode } from "react";
import { Button, Label, Meter, Slider } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer } from "./answer";

/** Lets the reader estimate a figure before the article gives it away. */
export function Guess({
  question,
  answer,
  total,
  unit,
  children,
}: {
  question: string;
  answer: number;
  /** The end of the scale: "of `total`" when it is a share. */
  total: number;
  /** What is counted, e.g. "of 22 sites" or "cookies". */
  unit: string;
  /** Shown with the answer. */
  children: ReactNode;
}) {
  const [guess, setGuess] = useState(Math.round(total / 2));
  const [open, setOpen] = useState(false);
  const off = Math.abs(guess - answer);
  const close = off <= total / 12;
  return (
    <TryIt title={question} intro="Make a guess before you read on.">
      <Slider
        value={guess}
        minValue={0}
        maxValue={total}
        isDisabled={open}
        onChange={(value) => setGuess(Number(value))}
      >
        <Label>Your guess</Label>
        <Slider.Output>
          {guess} {unit}
        </Slider.Output>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      {!open && (
        <Button
          variant="secondary"
          className="justify-self-start"
          onPress={() => setOpen(true)}
        >
          Show the answer
        </Button>
      )}
      <div aria-live="polite">
        {open && (
          <div className="grid gap-4">
            <Meter
              value={(100 * answer) / total}
              valueLabel={`${answer} ${unit}`}
            >
              <Label>What we found</Label>
              <Meter.Output />
              <Meter.Track>
                <Meter.Fill />
              </Meter.Track>
            </Meter>
            <Answer
              status={close ? "success" : "warning"}
              title={
                off === 0
                  ? "Exactly right"
                  : close
                    ? "Very close"
                    : guess < answer
                      ? "It is more than you thought"
                      : "It is less than you thought"
              }
            >
              {children}
            </Answer>
          </div>
        )}
      </div>
    </TryIt>
  );
}
