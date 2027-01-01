"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Choices, Tally } from "./answer";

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
  const [results, setResults] = useState<readonly boolean[]>([]);
  const right = results.filter(Boolean).length;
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
        <Tally results={results} />
        <Button
          variant="secondary"
          className="justify-self-start"
          onPress={() => {
            setRound(0);
            setResults([]);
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
      <Choices
        options={[
          [true, "It happened"],
          [false, "Made up"],
        ]}
        picked={answer}
        isRight={(value) => value === happened}
        onPick={(value) => {
          setAnswer(value);
          setResults([...results, value === happened]);
        }}
      />
      <div aria-live="polite" className="grid gap-4 empty:hidden">
        {answer !== undefined && (
          <>
            <Answer
              status={answer === happened ? "success" : "danger"}
              title={answer === happened ? "Right" : "Wrong"}
            >
              {explanation}
            </Answer>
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
