"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { textLink } from "../../../lib/link-style";
import { Findings, TryIt } from "./try-it";
import { Answer, Choices, Tally } from "./answer";

type Verdict = "good" | "bad" | "ugly";

const suspects: readonly {
  name: string;
  rides: string;
  stays: string;
  seen: string;
  verdict: Verdict;
  why: string;
}[] = [
  {
    name: "PHPSESSID",
    rides: "The website itself",
    stays: "Until you close the browser",
    seen: "Only in this town",
    verdict: "good",
    why: "It holds your visit together. Lock it up, and your cart is empty after every click.",
  },
  {
    name: "IDE",
    rides: "Google’s ads",
    stays: "More than a year",
    seen: "On 70 of 217 websites",
    verdict: "bad",
    why: "The same cookie on every site with Google’s ads. It knows where you were yesterday.",
  },
  {
    name: "OptanonConsent",
    rides: "The cookie banner",
    stays: "A year",
    seen: "On 41 of 217 websites",
    verdict: "good",
    why: "It looks shady, but it only remembers your answer to the banner. Even a no.",
  },
  {
    name: "bcookie",
    rides: "LinkedIn",
    stays: "A year",
    seen: "On 16 websites that aren’t LinkedIn",
    verdict: "ugly",
    why: "LinkedIn says it is there to detect abuse. But it usually rides in with LinkedIn’s ads.",
  },
  {
    name: "uid",
    rides: "Criteo, an ad company",
    stays: "More than a year",
    seen: "On 27 of 217 websites",
    verdict: "bad",
    why: "Criteo shows you the shoes you looked at yesterday. For that, it has to recognise you everywhere.",
  },
  {
    name: "_ga",
    rides: "Google Analytics",
    stays: "Two years",
    seen: "On 75 of 217 websites",
    verdict: "ugly",
    why: "It helps the owner count visitors and can’t follow you to other sites. But Google does the counting.",
  },
];

const verdicts: Record<Verdict, string> = {
  good: "this is one of the good",
  bad: "this is one of the bad",
  ugly: "this is an ugly one, so both answers count",
};

/** Six cookies on wanted posters: let them go or lock them up? */
export function WantedPosters() {
  const [index, setIndex] = useState(0);
  const [jailed, setJailed] = useState<boolean>();
  const [results, setResults] = useState<readonly boolean[]>([]);
  const right = results.filter(Boolean).length;
  const suspect = suspects[index];
  if (!suspect)
    return (
      <TryIt
        title="The town is quiet again"
        intro={`You were right about ${right} of ${suspects.length}. For the ugly ones, both answers count.`}
      >
        <Tally results={results} />
        <div>
          <Button
            variant="secondary"
            onPress={() => {
              setIndex(0);
              setResults([]);
            }}
          >
            Back to the saloon
          </Button>
        </div>
      </TryIt>
    );
  const ugly = suspect.verdict === "ugly";
  const isRight = (jail: boolean) =>
    ugly ? jail === jailed : jail === (suspect.verdict === "bad");
  const correct = jailed !== undefined && isRight(jailed);
  const label = verdicts[suspect.verdict];
  return (
    <TryIt
      title="Wanted"
      intro={`Suspect ${index + 1} of ${suspects.length}. You are the sheriff.`}
    >
      <div className="grid gap-4 rounded-2xl border-2 border-dashed border-border bg-background p-5">
        <p className="text-center font-mono text-2xl! font-bold wrap-anywhere sm:text-3xl!">
          {suspect.name}
        </p>
        <Findings
          rows={[
            ["Rides for", suspect.rides],
            ["Stays", suspect.stays],
            ["Last seen", suspect.seen],
          ]}
        />
      </div>
      <Choices
        options={[
          [false, "Let it go"],
          [true, "Lock it up"],
        ]}
        picked={jailed}
        isRight={isRight}
        onPick={(jail) => {
          setJailed(jail);
          setResults([
            ...results,
            ugly || jail === (suspect.verdict === "bad"),
          ]);
        }}
      />
      <div aria-live="polite" className="grid gap-4 empty:hidden">
        {jailed !== undefined && (
          <>
            <Answer
              status={correct ? "success" : "danger"}
              title={`${correct ? "Right" : "Wrong"}: ${label}`}
            >
              {suspect.why}{" "}
              <a className={textLink} href={`/cookies/${suspect.name}`}>
                Its file
              </a>
            </Answer>
            <div>
              <Button
                onPress={() => {
                  setJailed(undefined);
                  setIndex(index + 1);
                }}
              >
                {index + 1 < suspects.length ? "Next suspect" : "Result"}
              </Button>
            </div>
          </>
        )}
      </div>
    </TryIt>
  );
}
