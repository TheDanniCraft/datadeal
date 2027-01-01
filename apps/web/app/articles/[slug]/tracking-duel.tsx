"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Mark, Tally, marked } from "./answer";

type Side = readonly [name: string, cookies: number];
const rounds: readonly (readonly [Side, Side, string])[] = [
  [
    ["Banks", 18],
    ["Health sites", 16],
    "It was close. Both handle the most private things you have, and both still end up with more than a dozen cookies.",
  ],
  [
    ["Streaming sites", 13],
    ["Travel sites", 21],
    "Streaming sites know what you watch from your account. They need fewer helpers for that.",
  ],
  [
    ["Software companies", 20],
    ["Social networks", 14],
    "Social networks only show us a login box. What happens behind it, we can’t count.",
  ],
  [
    ["Shops", 34],
    ["News sites", 39],
    "The final. News sites win, and it isn’t an honour.",
  ],
];

/** Which kind of website leaves more cookies behind? Four duels. */
export function TrackingDuel() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number>();
  const [results, setResults] = useState<readonly boolean[]>([]);
  const right = results.filter(Boolean).length;
  const over = round === rounds.length;
  if (over)
    return (
      <TryIt
        title={`${right} of ${rounds.length} right`}
        intro={
          right === rounds.length
            ? "You have looked at your cookie list before, haven’t you?"
            : "Don’t worry. We were wrong too, before we counted."
        }
      >
        <Tally results={results} />
        <Button
          variant="secondary"
          className="justify-self-start"
          onPress={() => {
            setRound(0);
            setPicked(undefined);
            setResults([]);
          }}
        >
          Play again
        </Button>
      </TryIt>
    );
  const [first, second, verdict] = rounds[round];
  const sides = [first, second];
  const winner = first[1] > second[1] ? 0 : 1;
  return (
    <TryIt
      title="Who leaves more cookies?"
      intro={`Round ${round + 1} of ${rounds.length}. A typical site of each kind, after “Accept all”.`}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {sides.map(([name, cookies], index) => (
          <Button
            key={name}
            fullWidth
            variant="secondary"
            isDisabled={picked !== undefined}
            className={`h-auto flex-col gap-1 rounded-2xl px-4 py-5 disabled:opacity-100 ${picked !== undefined && (index === winner || index === picked) ? marked(index === winner) : ""}`}
            onPress={() => {
              setPicked(index);
              setResults([...results, index === winner]);
            }}
          >
            <span className="flex items-center gap-2 text-base font-semibold">
              {picked !== undefined &&
                (index === winner || index === picked) && (
                  <Mark right={index === winner} />
                )}
              {name}
            </span>
            <span className="text-2xl font-semibold tabular-nums">
              {picked === undefined ? "?" : cookies}
            </span>
          </Button>
        ))}
      </div>
      <div aria-live="polite" className="grid min-h-24 content-start gap-4">
        {picked !== undefined && (
          <>
            <Answer
              status={picked === winner ? "success" : "danger"}
              title={picked === winner ? "Right" : "Wrong"}
            >
              {verdict}
            </Answer>
            <Button
              className="justify-self-start"
              onPress={() => {
                setRound(round + 1);
                setPicked(undefined);
              }}
            >
              {round + 1 === rounds.length ? "See the result" : "Next round"}
            </Button>
          </>
        )}
      </div>
    </TryIt>
  );
}
