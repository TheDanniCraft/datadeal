"use client";

import { useState } from "react";
import { Button, Label, Switch, Tabs } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer } from "./answer";

const lists = {
  consent: [
    "Store information on your device",
    "Build an advertising profile",
    "Show personal ads",
  ],
  interest: ["Choose simple ads", "Measure ads", "Develop products"],
} as const;

/** A practice banner whose second list is easy to miss. */
export function SecondTab() {
  const [on, setOn] = useState<readonly string[]>(lists.interest);
  const [saved, setSaved] = useState(false);
  const agreed = lists.consent.filter((name) => on.includes(name)).length;
  const left = lists.interest.filter((name) => on.includes(name)).length;
  const list = (names: readonly string[]) => (
    <div className="grid gap-3 pt-3">
      {names.map((name) => (
        <Switch
          key={name}
          isSelected={on.includes(name)}
          isDisabled={saved}
          onChange={(value) =>
            setOn(value ? [...on, name] : on.filter((other) => other !== name))
          }
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{name}</Label>
          </Switch.Content>
        </Switch>
      ))}
    </div>
  );
  return (
    <TryIt
      title="We value your privacy"
      intro="A practice banner. You want to refuse everything. Save when you think you’re done."
    >
      <Tabs defaultSelectedKey="consent">
        <Tabs.ListContainer>
          <Tabs.List aria-label="Privacy settings">
            <Tabs.Tab id="consent" className="whitespace-nowrap">
              Consent
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="interest" className="whitespace-nowrap">
              Legitimate interest
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
        <Tabs.Panel id="consent">{list(lists.consent)}</Tabs.Panel>
        <Tabs.Panel id="interest">{list(lists.interest)}</Tabs.Panel>
      </Tabs>
      <div aria-live="polite" className="grid gap-4">
        {saved && (
          <Answer
            status={agreed + left === 0 ? "success" : "danger"}
            title={
              agreed + left === 0 ? "A real no" : `${agreed + left} still on`
            }
          >
            {agreed > 0
              ? "You switched something on yourself. That one counts as a yes."
              : left > 0
                ? "You refused the first list. The second tab was on from the start, and nobody mentioned it."
                : "You found the second tab. Many people never open it."}
          </Answer>
        )}
        <Button
          className="justify-self-start"
          variant={saved ? "secondary" : "primary"}
          onPress={() => {
            if (saved) setOn(lists.interest);
            setSaved(!saved);
          }}
        >
          {saved ? "Try again" : "Save my choices"}
        </Button>
      </div>
    </TryIt>
  );
}
