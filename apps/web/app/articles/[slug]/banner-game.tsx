"use client";

import { useState } from "react";
import { Button, Label, Switch } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer } from "./answer";

const purposes = ["Statistics", "Personal ads", "Social media", "Partners"];

/** A cookie banner that makes refusing hard; counts the clicks it takes. */
export function BannerGame() {
  const [clicks, setClicks] = useState(0);
  const [view, setView] = useState<"banner" | "settings" | "yes" | "no">(
    "banner",
  );
  const [on, setOn] = useState(purposes);
  const press = (next: typeof view) => {
    setClicks(clicks + 1);
    setView(next);
  };
  const restart = () => {
    setClicks(0);
    setView("banner");
    setOn(purposes);
  };
  const count = `${clicks} ${clicks === 1 ? "click" : "clicks"}`;
  return (
    <TryIt
      title="Can you say no to this banner?"
      intro="An invented banner of the unfair kind. Try to refuse everything. It sets no cookies, whatever you press."
    >
      <div
        aria-live="polite"
        className="grid gap-5 rounded-2xl border border-border bg-background p-5"
      >
        {view === "banner" && (
          <>
            <p className="font-semibold">We value your privacy</p>
            <p className="text-sm text-muted">
              We and our 847 partners use cookies to give you the best possible
              experience.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onPress={() => press("yes")}>Accept all</Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-muted"
                onPress={() => press("settings")}
              >
                Settings
              </Button>
            </div>
          </>
        )}
        {view === "settings" && (
          <>
            <p className="font-semibold">Your settings</p>
            <div className="grid gap-3">
              {purposes.map((purpose) => (
                <Switch
                  key={purpose}
                  isSelected={on.includes(purpose)}
                  onChange={(selected: boolean) => {
                    setClicks(clicks + 1);
                    setOn(
                      selected
                        ? [...on, purpose]
                        : on.filter((name) => name !== purpose),
                    );
                  }}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <Label>{purpose}</Label>
                  </Switch.Content>
                </Switch>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button onPress={() => press("yes")}>Accept all</Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-muted"
                onPress={() => press(on.length ? "yes" : "no")}
              >
                Save selection
              </Button>
            </div>
          </>
        )}
        {(view === "yes" || view === "no") && (
          <>
            <Answer
              status={view === "no" ? "success" : "danger"}
              title={
                view === "no"
                  ? `You said no. It took ${count}.`
                  : on.length < purposes.length || clicks > 1
                    ? `You agreed after ${count}, at least to a part.`
                    : "You agreed, with a single click."
              }
            >
              {view === "no"
                ? "Saying yes would have taken one. On a fair banner, so does saying no."
                : "That is what a banner like this is built for. Saying no takes six clicks here."}
            </Answer>
            <Button
              variant="secondary"
              className="justify-self-start"
              onPress={restart}
            >
              Try again
            </Button>
          </>
        )}
      </div>
    </TryIt>
  );
}
