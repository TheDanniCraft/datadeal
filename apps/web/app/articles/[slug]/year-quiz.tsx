"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const statements = [
  [
    "Google was fined 403 million euros over location data.",
    true,
    "In September, by Ireland. It was about the years 2018 to 2020.",
  ],
  [
    "The EU abolished the cookie banner.",
    false,
    "It is still discussing it. Until then, keep clicking.",
  ],
  [
    "Websites in Britain may now count visitors without asking.",
    true,
    "Since February, under certain conditions. Advertising still needs a yes.",
  ],
  [
    "Chrome switched off third-party cookies.",
    false,
    "Google had planned it for years, and then dropped the plan. They are staying.",
  ],
  [
    "Disney had to pay because “no” only worked on one device.",
    true,
    "2.75 million dollars, in California.",
  ],
] as const;

/** Did it happen in 2026? One statement at a time. */
export function YearQuiz() {
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<boolean>();
  const [right, setRight] = useState(0);
  if (round === statements.length)
    return (
      <TryIt
        title={`${right} of ${statements.length} right`}
        intro={
          right === statements.length
            ? "You could have written this article."
            : "No problem. The rest of the article is for you."
        }
      >
        <Button
          variant="secondary"
          className="justify-self-start"
          onPress={() => {
            setRound(0);
            setRight(0);
          }}
        >
          Play again
        </Button>
      </TryIt>
    );
  const [text, happened, explanation] = statements[round];
  return (
    <TryIt
      title="Did that really happen in 2026?"
      intro={`Statement ${round + 1} of ${statements.length}`}
    >
      <p className="text-xl! leading-snug font-semibold text-balance">{text}</p>
      <div aria-live="polite" className="grid min-h-24 content-start gap-4">
        {answer === undefined ? (
          <div className="flex gap-3">
            {[true, false].map((value) => (
              <Button
                key={String(value)}
                variant="secondary"
                onPress={() => {
                  setAnswer(value);
                  if (value === happened) setRight(right + 1);
                }}
              >
                {value ? "It happened" : "Made up"}
              </Button>
            ))}
          </div>
        ) : (
          <>
            <p>
              <strong>{answer === happened ? "Right." : "Wrong."}</strong>{" "}
              {explanation}
            </p>
            <Button
              className="justify-self-start"
              onPress={() => {
                setRound(round + 1);
                setAnswer(undefined);
              }}
            >
              {round + 1 === statements.length ? "See the result" : "Next"}
            </Button>
          </>
        )}
      </div>
    </TryIt>
  );
}
