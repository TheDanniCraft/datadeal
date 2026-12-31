"use client";

import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

const ways = {
  google: {
    name: "Google",
    site: [
      ["Name", "Alex Example"],
      ["Email", "alex@mail.example"],
      ["Picture", "Your profile picture"],
      ["Password", "Never"],
    ],
    helper: [
      ["Which site", "Yes"],
      ["When you sign in there", "Yes"],
      ["What you do there", "Not this way"],
    ],
    lost: "Lose your Google account, and you may be locked out here too.",
  },
  apple: {
    name: "Apple",
    site: [
      ["Name", "Whatever you type in"],
      ["Email", "x7k2p@relay.example"],
      ["Picture", "–"],
      ["Password", "Never"],
    ],
    helper: [
      ["Which site", "Yes"],
      ["When you sign in there", "Yes, but it says it doesn’t track you"],
      ["What you do there", "Not this way"],
    ],
    lost: "With a hidden address, the site can’t link you to your other accounts by email. But without your Apple Account, mail from the site no longer reaches you.",
  },
  own: {
    name: "Email and password",
    site: [
      ["Name", "Only if it asks"],
      ["Email", "The one you enter"],
      ["Picture", "–"],
      ["Password", "Yes, hopefully well protected"],
    ],
    helper: [
      ["Which site", "Nobody else is told"],
      ["When you sign in there", "Nobody else is told"],
      ["What you do there", "Nobody else is told"],
    ],
    lost: "Nobody stands in between. In return, a strong password of its own for this site is up to you, best kept in a password manager.",
  },
} as const;
type Way = keyof typeof ways;

/** Compares what a site and a sign-in company learn, by way of signing in. */
export function SignInChoice() {
  const [way, setWay] = useState<Way>("google");
  const { site, helper, lost, name } = ways[way];
  return (
    <TryIt
      title="Which button do you press?"
      intro="You want an account with a made-up recipe site. Choose how to sign up and compare who learns what."
    >
      <ToggleButtonGroup
        aria-label="Way to sign in"
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        className="flex-wrap"
        selectedKeys={[way]}
        onSelectionChange={(keys) => setWay([...keys][0] as Way)}
      >
        {(Object.keys(ways) as Way[]).map((id) => (
          <ToggleButton key={id} id={id}>
            {ways[id].name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-2 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">The recipe site gets</p>
          <Findings rows={site} />
        </div>
        <div className="grid content-start gap-2 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">
            {way === "own" ? "Another company learns" : `${name} learns`}
          </p>
          <Findings rows={helper} />
        </div>
      </div>
      <p aria-live="polite" className="min-h-18 text-muted">
        {lost}
      </p>
    </TryIt>
  );
}
