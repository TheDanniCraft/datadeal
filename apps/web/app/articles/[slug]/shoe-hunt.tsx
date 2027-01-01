"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Mark, marked } from "./answer";

/** Whether DataDeal's report on the site saw Criteo, as of 1 January 2027. */
const sites = [
  ["The Guardian", true],
  ["Wikipedia", false],
  ["heise", true],
  ["Netflix", false],
  ["Lidl", true],
  ["NHS", false],
  ["wetter.com", true],
  ["Otto", false],
] as const;

/** The reader picks the websites where they expect Criteo. */
export function ShoeHunt() {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [open, setOpen] = useState(false);
  const right = sites.filter(
    ([name, found]) => picked.includes(name) === found,
  ).length;
  return (
    <TryIt
      title="Where are the shoes waiting?"
      intro="On four of these eight websites, we met Criteo. Tap the ones you suspect."
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {sites.map(([name, found]) => {
          const chosen = picked.includes(name);
          return (
            <Button
              key={name}
              fullWidth
              variant={!open && chosen ? "primary" : "secondary"}
              aria-pressed={chosen}
              isDisabled={open}
              className={`h-auto flex-col gap-1 rounded-2xl px-3 py-4 disabled:opacity-100 ${open ? marked(chosen === found) : ""}`}
              onPress={() =>
                setPicked(
                  chosen
                    ? picked.filter((other) => other !== name)
                    : [...picked, name],
                )
              }
            >
              <span className="flex items-center gap-1.5 font-semibold">
                {open && <Mark right={chosen === found} />}
                {name}
              </span>
              {open && (
                <span className="text-xs font-normal text-muted">
                  {found ? "👟 Criteo" : "no shoes"}
                </span>
              )}
            </Button>
          );
        })}
      </div>
      <div aria-live="polite" className="grid gap-4">
        {open ? (
          <Answer
            status={right === 8 ? "success" : right > 4 ? "warning" : "danger"}
            title={`${right} of 8 right`}
          >
            {right === 8
              ? "You have been followed by shoes before."
              : "You can’t tell from the outside. That is rather the point."}
          </Answer>
        ) : (
          <Button
            className="justify-self-start"
            isDisabled={picked.length === 0}
            onPress={() => setOpen(true)}
          >
            Look for the shoes
          </Button>
        )}
      </div>
    </TryIt>
  );
}
