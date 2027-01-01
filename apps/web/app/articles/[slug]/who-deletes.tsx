"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Mark, marked } from "./answer";

type Side = "collects" | "deletes";

const companies: {
  name: string;
  side: Side;
  family: "Tesonet’s circle" | "Onerep’s founder";
  text: string;
}[] = [
  {
    name: "Incogni",
    side: "deletes",
    family: "Tesonet’s circle",
    text: "Writes to data brokers for you. It belongs to the Surfshark group.",
  },
  {
    name: "Nuwber",
    side: "collects",
    family: "Onerep’s founder",
    text: "A people-search site that sells reports on private individuals.",
  },
  {
    name: "Oxylabs",
    side: "collects",
    family: "Tesonet’s circle",
    text: "Sells tools for collecting data from websites on a large scale.",
  },
  {
    name: "Onerep",
    side: "deletes",
    family: "Onerep’s founder",
    text: "Removes people from people-search sites, for a fee.",
  },
  {
    name: "Optery",
    side: "deletes",
    family: "Tesonet’s circle",
    text: "Also removes your data. The Surfshark group bought it in 2026.",
  },
];

/** Readers sort real companies, then see which of them belong together. */
export function WhoDeletes() {
  const [answers, setAnswers] = useState<Record<string, Side>>({});
  const given = Object.keys(answers).length;
  const right = companies.filter(
    ({ name, side }) => answers[name] === side,
  ).length;
  const done = given === companies.length;

  return (
    <TryIt
      title="Who collects, who deletes?"
      intro="Five real companies. Some earn money by collecting data, others by deleting it. Can you tell from the name?"
    >
      <ul className="mt-0! grid list-none! gap-3 pl-0! [&>li]:mt-0!">
        {companies.map(({ name, side, family, text }) => {
          const answer = answers[name];
          return (
            <li
              key={name}
              className={`flex min-h-20 flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background px-4 py-3 sm:px-5 ${answer ? marked(answer === side) : ""}`}
            >
              <div className="min-w-0 flex-1 basis-52">
                <p className="font-semibold">{name}</p>
                {answer && <p className="text-sm! text-muted">{text}</p>}
                {done && (
                  <p
                    className={`text-sm! font-medium ${family === "Onerep’s founder" ? "text-warning" : "text-accent"}`}
                  >
                    {family}
                  </p>
                )}
              </div>
              {answer ? (
                <p className="flex items-center gap-2 font-semibold">
                  <Mark right={answer === side} />
                  {answer === side ? "Right" : "Wrong"}: it {side}
                </p>
              ) : (
                <div className="flex gap-2">
                  {(["collects", "deletes"] as const).map((choice) => (
                    <Button
                      key={choice}
                      size="sm"
                      variant="secondary"
                      aria-label={`${name} ${choice} data`}
                      onPress={() => setAnswers({ ...answers, [name]: choice })}
                    >
                      {choice === "collects" ? "Collects" : "Deletes"}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <p aria-live="polite" className="min-h-12 flex-1 basis-64 text-muted">
          {done
            ? `${right} of ${companies.length} right. Now look at the coloured lines: the five come from only two circles, and each circle has somebody on both sides.`
            : `${given} of ${companies.length} answered.`}
        </p>
        {given > 0 && (
          <Button size="sm" variant="ghost" onPress={() => setAnswers({})}>
            Start over
          </Button>
        )}
      </div>
    </TryIt>
  );
}
