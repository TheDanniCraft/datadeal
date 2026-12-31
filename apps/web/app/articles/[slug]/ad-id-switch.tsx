"use client";

import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { TryIt } from "./try-it";

const apps = [
  ["Weather app", "is in Hamburg, near the zoo"],
  ["Puzzle game", "was awake at 3:12"],
  ["Shopping app", "compared four prams"],
] as const;

const choices = {
  keep: {
    label: "Leave it on",
    id: "3840…40000d",
    verdict: "One person, three facts. Congratulations on the baby.",
  },
  reset: {
    label: "Reset it",
    id: "91c2…7be115",
    verdict:
      "A new number, but again the same one for everybody. The old profile stops growing, and a new one begins.",
  },
  remove: {
    label: "Delete it",
    id: "0000…000000",
    verdict:
      "Three facts about three strangers. With this number, nobody can tell that it was always you.",
  },
} as const;
type Choice = keyof typeof choices;

/** Shows what an ad company can put together with and without the ID. */
export function AdIdSwitch() {
  const [choice, setChoice] = useState<Choice>("keep");
  const { id, verdict } = choices[choice];
  const linked = choice !== "remove";
  return (
    <TryIt
      title="What do three apps know together?"
      intro="They all report to the same advertising company. Decide what happens to your advertising ID."
    >
      <ToggleButtonGroup
        aria-label="Your advertising ID"
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        className="flex-wrap"
        selectedKeys={[choice]}
        onSelectionChange={(keys) => setChoice([...keys][0] as Choice)}
      >
        {(Object.keys(choices) as Choice[]).map((key) => (
          <ToggleButton key={key} id={key}>
            {choices[key].label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 sm:px-5">
        <p className="text-sm! text-muted">Your phone’s number</p>
        <p
          className={`font-mono font-semibold ${linked ? "text-danger" : "text-success"}`}
        >
          {id}
        </p>
      </div>
      <div className="grid gap-3">
        <p className="text-sm! text-muted">
          What the advertising company writes down
        </p>
        <div
          className={`grid rounded-2xl transition-all duration-300 motion-reduce:transition-none ${linked ? "gap-0 border border-danger bg-background" : "gap-3 border border-transparent"}`}
        >
          {apps.map(([app, fact], index) => (
            <div
              key={app}
              className={`px-4 py-3 sm:px-5 ${linked ? "" : "rounded-2xl border border-dashed border-border bg-background"}`}
            >
              <p className="text-sm! text-muted">
                {app} · <span className="font-mono">{id}</span>
              </p>
              <p>
                {linked && index > 0 ? "The same person " : "Somebody "}
                {fact}
              </p>
            </div>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="min-h-12 text-muted">
        {verdict}
      </p>
    </TryIt>
  );
}
