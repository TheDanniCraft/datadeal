"use client";

import { useState } from "react";
import { Button, Switch } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer } from "./answer";

const own = "you@mail.example";
const shops = [
  { name: "Shoe shop", alias: "maple.k4f9@alias.example" },
  { name: "Pizza place", alias: "river.x7c2@alias.example" },
  { name: "Fitness app", alias: "cloud.m3t8@alias.example" },
  { name: "Concert tickets", alias: "amber.q6w1@alias.example" },
];
const spam = [
  "You have won a fridge",
  "Your parcel is waiting (it isn’t)",
  "Lonely investors near you",
];
/** Which shop leaks, round after round. */
const leaks = [2, 0, 3, 1];

/** Find the shop that leaked the address, with one address or one for each. */
export function AliasGame() {
  const [aliases, setAliases] = useState(false);
  const [round, setRound] = useState(0);
  const [blamed, setBlamed] = useState<number>();
  const leak = leaks[round % leaks.length]!;
  const solved = aliases && blamed === leak;

  return (
    <TryIt
      title="Who gave away your address?"
      intro="You signed up in four places. Since yesterday you’ve been getting spam. One of the four is to blame. Which one?"
    >
      <Switch
        isSelected={aliases}
        onChange={(on) => {
          setAliases(on);
          setBlamed(undefined);
        }}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          I gave each of them its own address
        </Switch.Content>
      </Switch>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-3 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">Your inbox</p>
          {solved ? (
            <p className="grid min-h-48 place-items-center text-center text-muted">
              Silence. Whatever they send to that address now goes nowhere.
            </p>
          ) : (
            <ul className="mt-0! grid min-h-48 list-none! content-start gap-3 pl-0! [&>li]:mt-0!">
              {spam.map((subject) => (
                <li key={subject}>
                  <p className="text-sm! font-semibold">{subject}</p>
                  <p className="text-xs! wrap-anywhere text-muted">
                    To: {aliases ? shops[leak]!.alias : own}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid content-start gap-3 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">Where you signed up</p>
          <ul className="mt-0! grid list-none! gap-3 pl-0! [&>li]:mt-0!">
            {shops.map(({ name, alias }, index) => (
              <li
                key={name}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm! font-semibold">{name}</p>
                  <p className="text-xs! wrap-anywhere text-muted">
                    {aliases ? alias : own}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={solved}
                  aria-label={`${name}: it was them`}
                  onPress={() => setBlamed(index)}
                >
                  It’s them
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="grid justify-items-start gap-4">
        <div aria-live="polite" className="w-full">
          {blamed === undefined ? (
            <p className="text-muted">
              {aliases
                ? "Compare the addresses."
                : "All four know the same address. Good luck."}
            </p>
          ) : solved ? (
            <Answer status="success" title={`Got it: ${shops[leak]!.name}`}>
              You switched off one address, and the other three still work.
            </Answer>
          ) : aliases ? (
            <Answer
              status="danger"
              title={`Wrong: ${shops[blamed]!.name} is innocent`}
            >
              Look at who the spam is addressed to.
            </Answer>
          ) : (
            <Answer
              status="warning"
              title={`${shops[blamed]!.name}? Maybe. Maybe not.`}
            >
              You can’t tell, and the spam keeps coming. Now flip the switch.
            </Answer>
          )}
        </div>
        {solved && (
          <Button
            onPress={() => {
              setRound(round + 1);
              setBlamed(undefined);
            }}
          >
            Another one
          </Button>
        )}
      </div>
    </TryIt>
  );
}
