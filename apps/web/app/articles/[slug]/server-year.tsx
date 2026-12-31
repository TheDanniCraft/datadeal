"use client";

import { useEffect, useState } from "react";
import { Button, Switch } from "@heroui/react";
import { TryIt } from "./try-it";

const choices = [
  ["password", "A password of its own instead of “admin”"],
  ["updates", "Updates install themselves"],
  ["hidden", "Only reachable through my own VPN"],
  ["backup", "A backup in another place"],
] as const;
type Choice = (typeof choices)[number][0];

/** What happens in the year, and how it ends with these choices. */
const events: {
  month: string;
  what: string;
  end: (on: readonly Choice[]) => [good: boolean, text: string];
}[] = [
  {
    month: "January",
    what: "A bot tries the password “admin” on every server it finds.",
    end: (on) =>
      on.includes("hidden")
        ? [true, "It doesn’t find yours."]
        : on.includes("password")
          ? [true, "It knocks, fails and moves on."]
          : [false, "It is in. It didn’t even need a second try."],
  },
  {
    month: "May",
    what: "A security hole in your photo app becomes known.",
    end: (on) =>
      on.includes("updates")
        ? [true, "Fixed overnight, while you were asleep."]
        : on.includes("hidden")
          ? [true, "Nobody outside can reach it. You have time to update."]
          : [
              false,
              "You read about it in June. Somebody else read about it in May.",
            ],
  },
  {
    month: "July",
    what: "A big new version of the photo app rebuilds its database, and something goes wrong.",
    end: (on) =>
      !on.includes("updates")
        ? [true, "You read about the trouble first, and wait for the repair."]
        : on.includes("backup")
          ? [
              true,
              "It installed itself at night and won’t start. You go back to yesterday’s backup.",
            ]
          : [
              false,
              "It installed itself at night and won’t start. There is no way back to the old version.",
            ],
  },
  {
    month: "September",
    what: "The hard disk dies.",
    end: (on) =>
      on.includes("backup")
        ? [true, "A lost Saturday, but everything is back."]
        : [false, "Ten years of photos are gone. There is nobody to call."],
  },
];

/** The reader sets up a home server and watches a year go by. */
export function ServerYear() {
  const [on, setOn] = useState<readonly Choice[]>([]);
  /** Undefined before the start, then the number of events so far. */
  const [passed, setPassed] = useState<number>();
  const running = passed !== undefined && passed < events.length;
  const over = passed === events.length;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setPassed(passed + 1), 1300);
    return () => clearTimeout(timer);
  }, [running, passed]);

  const well = events.filter(({ end }) => end(on)[0]).length;

  return (
    <TryIt
      title="Run your own server for a year"
      intro="Your photos have moved from the big cloud to a little box at home. Choose how you set it up, then let a year go by."
    >
      <div className="grid gap-3">
        {choices.map(([choice, label]) => (
          <Switch
            key={choice}
            isSelected={on.includes(choice)}
            isDisabled={running}
            onChange={(selected) => {
              setOn(
                selected
                  ? [...on, choice]
                  : on.filter((other) => other !== choice),
              );
              setPassed(undefined);
            }}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              {label}
            </Switch.Content>
          </Switch>
        ))}
      </div>
      <ol
        aria-live="polite"
        className="mt-0! grid list-none! gap-3 pl-0! [&>li]:mt-0!"
      >
        {events.map(({ month, what, end }, index) => {
          const shown = passed !== undefined && index < passed;
          const [good, text] = end(on);
          return (
            <li
              key={month}
              className={`min-h-28 rounded-2xl border bg-background px-4 py-3 sm:min-h-24 sm:px-5 ${shown ? (good ? "border-success" : "border-danger") : "border-dashed border-border"}`}
            >
              <p className="text-sm! text-muted">{month}</p>
              {shown && (
                <>
                  <p>{what}</p>
                  <p
                    className={`font-semibold ${good ? "text-success" : "text-danger"}`}
                  >
                    {text}
                  </p>
                </>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex min-h-12 flex-wrap items-center gap-4">
        <Button isDisabled={running} onPress={() => setPassed(0)}>
          {over ? "Another year" : "Let the year go by"}
        </Button>
        <p className="flex-1 basis-56 text-muted">
          {over &&
            (well === events.length
              ? "A quiet year. That is the whole job: making sure nothing happens."
              : `${events.length - well} of ${events.length} went wrong. With a big provider, somebody else would have taken care of it. Change the switches and try again.`)}
        </p>
      </div>
    </TryIt>
  );
}
