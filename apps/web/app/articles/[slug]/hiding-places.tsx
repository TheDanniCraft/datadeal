"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";

const places = {
  cookie: { name: "Cookie", note: "Sent along with every visit" },
  local: { name: "Local storage", note: "Stays until somebody deletes it" },
  session: { name: "Session storage", note: "Until you close the tab" },
} as const;
type Place = keyof typeof places;
type Memory = Partial<Record<Place, string>>;

/** Made-up visitor numbers, one for each time the shop has to start over. */
const numbers = ["4711", "5830", "6294", "7105", "8016"];

/** A shop that writes its number for you down in three places. */
export function HidingPlaces() {
  const [memory, setMemory] = useState<Memory>({});
  const [used, setUsed] = useState(0);
  const [visits, setVisits] = useState(0);
  const [onPage, setOnPage] = useState(false);
  const [said, setSaid] = useState(
    "Open the shop first. Then try to make it forget you.",
  );

  const visit = () => {
    const found = (Object.keys(places) as Place[]).find((key) => memory[key]);
    const number = found ? memory[found]! : numbers[used % numbers.length];
    const missing = Object.keys(places).length - Object.keys(memory).length;
    if (!found) setUsed(used + 1);
    setVisits(found ? visits + 1 : 1);
    setMemory({ cookie: number, local: number, session: number });
    setOnPage(true);
    setSaid(
      !found
        ? used
          ? "It worked! To the shop you are somebody new. It has written down a new number straight away, though."
          : "The shop doesn’t know you yet. It gives you a number and writes it down in three places."
        : missing
          ? `Recognized. The number was still in the ${places[found].name.toLowerCase()}, and the shop has copied it back to where it was missing.`
          : "Recognized, of course. Nothing was deleted.",
    );
  };
  const forget = (keys: readonly Place[], text: string) => {
    setMemory(
      Object.fromEntries(
        Object.entries(memory).filter(([key]) => !keys.includes(key as Place)),
      ),
    );
    setOnPage(false);
    setSaid(text);
  };
  const isNew = used === 0;

  return (
    <TryIt
      title="Make the shop forget you"
      intro="This made-up shop wants to recognize you. Delete what you like, then open it again."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid min-h-40 content-center justify-items-center gap-2 rounded-2xl border border-border bg-background p-5 text-center">
          <p className="text-sm! text-muted">shop.example</p>
          {onPage ? (
            <>
              <p className="text-xl! font-semibold">
                {visits > 1 ? "Welcome back!" : "Hello, stranger."}
              </p>
              <p className="text-sm! text-muted tabular-nums">
                Visitor {memory.cookie}, visit number {visits}
              </p>
            </>
          ) : (
            <p className="text-muted">Closed</p>
          )}
        </div>
        <dl className="divide-y divide-separator rounded-2xl border border-border bg-background px-4 sm:px-5">
          {(Object.keys(places) as Place[]).map((key) => (
            <div
              key={key}
              className="flex items-center justify-between gap-4 py-3"
            >
              <dt>
                <span className="block text-sm font-medium">
                  {places[key].name}
                </span>
                <span className="block text-xs text-muted">
                  {places[key].note}
                </span>
              </dt>
              <dd
                className={`text-sm font-semibold tabular-nums ${memory[key] ? "text-warning" : "text-muted"}`}
              >
                {memory[key] ?? "empty"}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onPress={visit}>{isNew ? "Open the shop" : "Come back"}</Button>
        <Button
          variant="secondary"
          isDisabled={isNew}
          onPress={() =>
            forget(["session"], "The tab is closed. Did that help? Come back.")
          }
        >
          Close the tab
        </Button>
        <Button
          variant="secondary"
          isDisabled={isNew}
          onPress={() =>
            forget(["cookie"], "The cookie is gone. Did that help? Come back.")
          }
        >
          Delete the cookie
        </Button>
        <Button
          variant="secondary"
          isDisabled={isNew}
          onPress={() =>
            forget(
              ["cookie", "local", "session"],
              "Everything the site had stored is gone. Come back.",
            )
          }
        >
          Delete all site data
        </Button>
      </div>
      <p aria-live="polite" className="min-h-12 text-muted">
        {said}
      </p>
    </TryIt>
  );
}
