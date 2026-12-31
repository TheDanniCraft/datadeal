"use client";

import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { TryIt } from "./try-it";

const answers = {
  none: {
    label: "Wait",
    german: 3,
    english: 8,
    verdict:
      "Nobody has clicked anything. The typical English-language site is already talking to more than twice as many outside addresses.",
  },
  reject: {
    label: "Reject all",
    german: 4,
    english: 8,
    verdict:
      "Saying no keeps things roughly where they were. It doesn’t bring them back to zero.",
  },
  accept: {
    label: "Accept all",
    german: 17,
    english: 20,
    verdict: "One click, and the difference is almost gone.",
  },
} as const;
type Answer = keyof typeof answers;

/** The median number of outside addresses in both groups, by answer. */
export function BeforeYouAnswer() {
  const [answer, setAnswer] = useState<Answer>("none");
  const { german, english, verdict } = answers[answer];
  return (
    <TryIt
      title="Who is already there?"
      intro="A typical homepage from each group. Every dot is an outside address your browser contacts. Answer the cookie banner."
    >
      <ToggleButtonGroup
        aria-label="Your answer to the cookie banner"
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        className="flex-wrap"
        selectedKeys={[answer]}
        onSelectionChange={(keys) => setAnswer([...keys][0] as Answer)}
      >
        {(Object.keys(answers) as Answer[]).map((key) => (
          <ToggleButton key={key} id={key}>
            {answers[key].label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["Addresses ending in .de", german],
            ["English-language sites", english],
          ] as const
        ).map(([name, count]) => (
          <div
            key={name}
            className="grid content-start gap-3 rounded-2xl border border-border bg-background px-4 py-4 sm:px-5"
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm! text-muted">{name}</p>
              <p className="text-2xl! font-semibold tabular-nums">{count}</p>
            </div>
            <div aria-hidden="true" className="grid grid-cols-10 gap-2">
              {Array.from({ length: 20 }, (_, index) => (
                <span
                  key={index}
                  className={`aspect-square rounded-full transition-colors duration-300 motion-reduce:transition-none ${index < count ? "bg-danger" : "bg-foreground/10"}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p aria-live="polite" className="min-h-12 text-muted">
        {verdict}
      </p>
    </TryIt>
  );
}
