"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const exhibits = [
  {
    fact: "In 2025, 73% of the revenue of Google’s parent company came from ads.",
    but: "A motive isn’t an act. The same company also paid for the browser in which ad blockers became popular.",
  },
  {
    fact: "Companies may keep using the old method in Chrome. You may not.",
    but: "Google says that their internal software depends on it.",
  },
  {
    fact: "Ad blockers are still in Chrome’s store, and a study found that they block about as many ads as before.",
    but: "The study only looked at the homepages of popular websites. The most powerful blocker is gone.",
  },
  {
    fact: "Google raised the limit from 30,000 rules to as many as 330,000.",
    but: "Only after the first number had caused an outcry.",
  },
  {
    fact: "Google gives your privacy as a reason. But extensions may still watch what you load.",
    but: "A blocker that only hands over a list no longer needs that permission. That is real progress.",
  },
  {
    fact: "Apple introduced a similar system in Safari in 2015.",
    but: "Apple also likes to decide for its users. That others do it doesn’t make it right.",
  },
] as const;

/** Six facts to weigh, each followed by what the other side would say. */
export function Jury() {
  const [votes, setVotes] = useState<readonly boolean[]>([]);
  const [answered, setAnswered] = useState(false);
  const index = votes.length - (answered ? 1 : 0);
  const exhibit = exhibits[index];
  const suspicious = votes.filter(Boolean).length;
  if (!exhibit)
    return (
      <TryIt
        title="Your verdict"
        intro={`You found ${suspicious} of ${exhibits.length} exhibits suspicious.`}
      >
        <p>
          {suspicious >= 4
            ? "You don’t trust Google an inch. You are in large company, but none of this is proof."
            : suspicious <= 2
              ? "In doubt, for the accused. Google’s lawyers would like you."
              : "You are torn. So are we."}
        </p>
        <div>
          <Button variant="secondary" onPress={() => setVotes([])}>
            Reopen the case
          </Button>
        </div>
      </TryIt>
    );
  const vote = (value: boolean) => {
    setVotes([...votes, value]);
    setAnswered(true);
  };
  return (
    <TryIt
      title="You are the jury"
      intro={`Exhibit ${index + 1} of ${exhibits.length}. Does it make you suspicious?`}
    >
      <p className="text-xl! leading-snug font-semibold tracking-tight">
        {exhibit.fact}
      </p>
      <div aria-live="polite" className="grid min-h-36 content-start gap-4">
        {answered ? (
          <>
            <p>
              <span className="font-semibold">The other side: </span>
              {exhibit.but}
            </p>
            <div>
              <Button onPress={() => setAnswered(false)}>
                {index + 1 < exhibits.length
                  ? "Next exhibit"
                  : "To the verdict"}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onPress={() => vote(true)}>
              Suspicious
            </Button>
            <Button variant="secondary" onPress={() => vote(false)}>
              Sounds fair
            </Button>
          </div>
        )}
      </div>
    </TryIt>
  );
}
