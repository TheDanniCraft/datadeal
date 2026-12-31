"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const ways = [
  "A fake job interview",
  "A company it works with",
  "Stolen access data",
  "An old program at home",
] as const;
type Way = (typeof ways)[number];

const cases: { name: string; when: string; way: Way; text: string }[] = [
  {
    name: "IKEA",
    when: "December 2026",
    way: "A company it works with",
    text: "The data was taken from Yotpo, the service behind the customer reviews.",
  },
  {
    name: "1Password",
    when: "November 2026",
    way: "A fake job interview",
    text: "A developer was given a “coding test” on a private computer. It contained malware.",
  },
  {
    name: "Yazio",
    when: "November 2026",
    way: "Stolen access data",
    text: "Somebody used technical access data to get into the place where the company analyses its users.",
  },
  {
    name: "LastPass",
    when: "2022",
    way: "An old program at home",
    text: "An employee ran a media server at home that hadn’t been updated for more than two years.",
  },
];

/** Readers match real leaks with the way the attackers got in. */
export function HowTheyGotIn() {
  const [answers, setAnswers] = useState<Partial<Record<string, Way>>>({});
  const given = Object.keys(answers).length;
  const right = cases.filter(({ name, way }) => answers[name] === way).length;
  const current = cases[given];
  const last = cases[given - 1];

  return (
    <TryIt
      title="How did they get in?"
      intro="Four real leaks, four ways in. Each way belongs to one of them."
    >
      <div
        aria-live="polite"
        className="grid min-h-72 content-start gap-5 rounded-2xl border border-border bg-background p-4 sm:min-h-56 sm:p-5"
      >
        {last && (
          <div>
            <p
              className={`font-semibold ${answers[last.name] === last.way ? "text-success" : "text-danger"}`}
            >
              {answers[last.name] === last.way ? "Right" : "No"}. {last.name}:{" "}
              {last.way.toLowerCase()}
            </p>
            <p className="text-sm! text-muted">{last.text}</p>
          </div>
        )}
        {current ? (
          <div className="grid gap-3">
            <p className="text-lg! font-semibold">
              {current.name}{" "}
              <span className="font-normal text-muted">{current.when}</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ways.map((way) => (
                <Button
                  key={way}
                  variant="secondary"
                  className="w-full"
                  onPress={() =>
                    setAnswers({ ...answers, [current.name]: way })
                  }
                >
                  {way}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-lg! font-semibold">
              {right} of {cases.length} right
            </p>
            <p className="text-muted">
              Did you notice? Nobody had to break the encryption. In all four
              cases, somebody came in through a side door.
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="justify-self-start"
              onPress={() => setAnswers({})}
            >
              Start over
            </Button>
          </div>
        )}
      </div>
    </TryIt>
  );
}
