"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Choices, Tally } from "./answer";

const addresses: {
  address: string;
  watches: boolean;
  owner: string;
  why: string;
}[] = [
  {
    address: "doubleclick.net",
    watches: true,
    owner: "Google",
    why: "Delivers ads and recognises your browser across websites.",
  },
  {
    address: "fbcdn.net",
    watches: false,
    owner: "Meta",
    why: "Looks suspicious, but stores the pictures and files of Facebook and Instagram.",
  },
  {
    address: "demdex.net",
    watches: true,
    owner: "Adobe",
    why: "Collects what visitors do, so that companies can sort them into target groups.",
  },
  {
    address: "gstatic.com",
    watches: false,
    owner: "Google",
    why: "Delivers fonts, icons and scripts. Google does see your IP address when it does.",
  },
  {
    address: "bat.bing.com",
    watches: true,
    owner: "Microsoft",
    why: "Tells advertisers whether you did something after clicking their ad.",
  },
  {
    address: "cloudfront.net",
    watches: false,
    owner: "Amazon",
    why: "A delivery service that anybody can rent. Usually it only brings pictures and files, faster.",
  },
];

/** Guess which addresses in the browser's list are there to watch. */
export function AddressQuiz() {
  const [answers, setAnswers] = useState<readonly boolean[]>([]);
  const [shown, setShown] = useState(false);
  const over = answers.length === addresses.length && !shown;
  const index = shown ? answers.length - 1 : answers.length;
  const current = addresses[Math.min(index, addresses.length - 1)]!;
  const right = answers.filter(
    (answer, i) => answer === addresses[i]!.watches,
  ).length;
  const correct = shown && answers[index] === current.watches;

  return (
    <TryIt
      title="Watcher or helper?"
      intro="Is this address mainly there to watch you, or does it help the website to load?"
    >
      <div
        aria-live="polite"
        className="grid min-h-40 place-content-center justify-items-center gap-3 rounded-2xl border border-border bg-background p-5 text-center"
      >
        {over ? (
          <>
            <p className="text-3xl! font-semibold tabular-nums">
              {right} of {addresses.length}
            </p>
            <Tally
              results={answers.map(
                (answer, i) => answer === addresses[i]!.watches,
              )}
            />
            <p className="max-w-sm text-muted">
              {right === addresses.length
                ? "All right. You could read a network log for fun."
                : "The names give nothing away. That is exactly the problem with them."}
            </p>
          </>
        ) : (
          <>
            <p className="font-mono text-2xl! font-semibold wrap-anywhere">
              {current.address}
            </p>
            {shown && (
              <p className="text-muted">
                {current.watches ? "A watcher" : "A helper"}, from{" "}
                {current.owner}
              </p>
            )}
          </>
        )}
      </div>
      {!over && (
        <Choices
          options={[
            [true, "It watches"],
            [false, "It helps"],
          ]}
          picked={shown ? answers[index] : undefined}
          isRight={(watches) => watches === current.watches}
          onPick={(watches) => {
            setAnswers([...answers, watches]);
            setShown(true);
          }}
        />
      )}
      <div aria-live="polite" className="empty:hidden">
        {shown && (
          <Answer
            status={correct ? "success" : "danger"}
            title={correct ? "Right" : "Wrong"}
          >
            {current.why}
          </Answer>
        )}
      </div>
      <div className="flex min-h-12 flex-wrap items-center gap-3">
        {over ? (
          <Button onPress={() => setAnswers([])}>Play again</Button>
        ) : (
          shown && (
            <Button onPress={() => setShown(false)}>
              {answers.length === addresses.length ? "See the result" : "Next"}
            </Button>
          )
        )}
        {!over && (
          <p className="ml-auto text-sm! text-muted tabular-nums">
            {index + 1} of {addresses.length}
          </p>
        )}
      </div>
    </TryIt>
  );
}
