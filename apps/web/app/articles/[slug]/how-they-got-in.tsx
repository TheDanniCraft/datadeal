"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Choices, Tally } from "./answer";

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
  const [open, setOpen] = useState(false);
  const current = cases[given - (open ? 1 : 0)];
  const picked = current && answers[current.name];

  return (
    <TryIt
      title="How did they get in?"
      intro="Four real leaks, four ways in. Each way belongs to one of them."
    >
      {current ? (
        <>
          <p className="text-lg! font-semibold">
            {current.name}{" "}
            <span className="font-normal text-muted">{current.when}</span>
          </p>
          <Choices
            className="grid gap-2 sm:grid-cols-2 [&>*]:w-full"
            options={ways.map((way) => [way, way] as const)}
            picked={picked}
            isRight={(way) => way === current.way}
            onPick={(way) => {
              setAnswers({ ...answers, [current.name]: way });
              setOpen(true);
            }}
          />
          <div aria-live="polite" className="grid gap-4 empty:hidden">
            {picked && (
              <>
                <Answer
                  status={picked === current.way ? "success" : "danger"}
                  title={picked === current.way ? "Right" : "Wrong"}
                >
                  {current.text}
                </Answer>
                <Button
                  className="justify-self-start"
                  onPress={() => setOpen(false)}
                >
                  {given === cases.length ? "See the result" : "Next leak"}
                </Button>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-4">
          <p className="text-lg! font-semibold">
            {right} of {cases.length} right
          </p>
          <Tally
            results={cases.map(({ name, way }) => answers[name] === way)}
          />
          <p className="text-muted">
            Did you notice? Nobody had to break the encryption. In all four
            cases, somebody came in through a side door.
          </p>
          <Button
            variant="secondary"
            className="justify-self-start"
            onPress={() => setAnswers({})}
          >
            Play again
          </Button>
        </div>
      )}
    </TryIt>
  );
}
