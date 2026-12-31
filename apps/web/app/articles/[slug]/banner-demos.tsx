"use client";

import { useState, type ReactNode } from "react";
import { Button, Label, Switch, ToggleButton } from "@heroui/react";
import { TryIt } from "./try-it";

/** A picture of a button in a picture of a banner; pressing it does nothing. */
function Fake({
  look = "plain",
  children,
}: {
  look?: "plain" | "loud" | "faint";
  children: ReactNode;
}) {
  return (
    <span
      className={
        look === "faint"
          ? "text-xs text-muted/70"
          : `rounded-full px-4 py-2 text-sm font-medium ${look === "loud" ? "bg-accent text-accent-foreground" : "bg-foreground/10"}`
      }
    >
      {children}
    </span>
  );
}

const tricks = [
  {
    id: "colour",
    name: "Give only “yes” a colour",
    effect: "Your eye lands on “yes” before you have read a word.",
  },
  {
    id: "shrink",
    name: "Turn “no” into small print",
    effect: "“No” is still there. It just doesn’t look like a button any more.",
  },
  {
    id: "hide",
    name: "Hide “no” in the settings",
    effect: "Saying no now takes more clicks than saying yes.",
  },
  {
    id: "ticks",
    name: "Tick the boxes in advance",
    effect: "Whoever does nothing agrees. In the EU, that isn’t valid consent.",
  },
  {
    id: "guilt",
    name: "Make “no” feel bad",
    effect: "It isn’t a question about data any more, but about being nice.",
  },
] as const;

/** Turns a fair banner into an unfair one, one trick at a time. */
export function BannerWorkshop() {
  const [on, setOn] = useState<readonly string[]>([]);
  const has = (id: (typeof tricks)[number]["id"]) => on.includes(id);
  const latest = tricks.find(({ id }) => id === on.at(-1));
  const no = has("hide")
    ? "Settings"
    : has("guilt")
      ? "No, I don’t care about good journalism"
      : "Reject all";
  // Settings, then each box that is ticked in advance, then save.
  const clicks = has("hide") ? (has("ticks") ? 5 : 2) : 1;
  return (
    <TryIt
      title="Build the worst banner you can"
      intro="It starts out fair. Switch on one trick after the other and watch what happens to “no”."
    >
      <div
        role="img"
        aria-label={`A cookie banner with ${on.length} of ${tricks.length} tricks`}
        className="grid gap-4 rounded-2xl border border-border bg-background p-5 shadow-lg"
      >
        <span className="text-lg font-semibold">
          {has("guilt")
            ? "Help us stay free!"
            : "May we use cookies for statistics and ads?"}
        </span>
        <span className="text-sm text-muted">
          {has("guilt")
            ? "Our journalists work day and night for you. With one click, you make that possible."
            : "You can change your mind at any time."}
        </span>
        {has("ticks") && (
          <span className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {["Statistics", "Ads", "Partners"].map((name) => (
              <span key={name} className="flex items-center gap-2">
                <svg viewBox="0 0 16 16" className="size-4">
                  <rect width={16} height={16} rx={4} className="fill-accent" />
                  <path
                    d="m4 8 3 3 5-6"
                    strokeWidth={2}
                    className="fill-none stroke-accent-foreground"
                  />
                </svg>
                {name}
              </span>
            ))}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-3">
          <Fake look={has("colour") ? "loud" : "plain"}>
            {has("guilt") ? "Yes, I’ll help" : "Accept all"}
          </Fake>
          <Fake look={has("shrink") ? "faint" : "plain"}>{no}</Fake>
        </span>
      </div>
      <div className="grid gap-3">
        {tricks.map(({ id, name }) => (
          <Switch
            key={id}
            isSelected={on.includes(id)}
            onChange={(selected: boolean) =>
              setOn(selected ? [...on, id] : on.filter((other) => other !== id))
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
      <div aria-live="polite" className="grid gap-1">
        <p>
          Yes: <strong>1 click</strong>. No:{" "}
          <strong>
            {clicks} {clicks === 1 ? "click" : "clicks"}
          </strong>
          .
        </p>
        <p className="text-muted">
          {latest
            ? latest.effect
            : "Two equal buttons and a plain question. This is what fair looks like."}
        </p>
      </div>
    </TryIt>
  );
}

const tiers = ["S", "A", "B", "C", "F"] as const;
type Tier = (typeof tiers)[number];
const tierColor: Record<Tier, string> = {
  S: "bg-success/30",
  A: "bg-success/15",
  B: "bg-warning/20",
  C: "bg-warning/35",
  F: "bg-danger/30",
};

const banners: readonly {
  name: string;
  mine: Tier;
  why: string;
  picture: ReactNode;
}[] = [
  {
    name: "Two equal buttons",
    mine: "A",
    why: "A real choice. It is still a banner, though.",
    picture: (
      <>
        <Fake>Accept all</Fake>
        <Fake>Reject all</Fake>
      </>
    ),
  },
  {
    name: "Only one has a colour",
    mine: "B",
    why: "One click each, but one of them is shouting.",
    picture: (
      <>
        <Fake look="loud">Accept all</Fake>
        <Fake>Reject all</Fake>
      </>
    ),
  },
  {
    name: "“No” is in the settings",
    mine: "C",
    why: "It is possible to refuse. You just have to want it badly.",
    picture: (
      <>
        <Fake look="loud">Accept all</Fake>
        <Fake look="faint">Settings</Fake>
      </>
    ),
  },
  {
    name: "Accept or pay",
    mine: "C",
    why: "Honest about the price, but “no” costs money.",
    picture: (
      <>
        <Fake look="loud">Accept and read</Fake>
        <Fake>€4.99 a month</Fake>
      </>
    ),
  },
  {
    name: "Just “OK”",
    mine: "F",
    why: "A question with a single answer isn’t a question.",
    picture: <Fake look="loud">OK</Fake>,
  },
  {
    name: "No banner needed",
    mine: "S",
    why: "The site only sets what it needs, so it has nothing to ask.",
    picture: (
      <span className="text-sm text-muted">(Nothing. Just the page.)</span>
    ),
  },
];

/** The reader sorts banner types into tiers, then sees the author's list. */
export function BannerTierList() {
  const [placed, setPlaced] = useState<readonly Tier[]>([]);
  const [mine, setMine] = useState(false);
  const current = banners[placed.length];
  const tierOf = (index: number) =>
    mine ? banners[index].mine : placed[index];
  return (
    <TryIt
      title="Make your own banner tier list"
      intro="Six kinds of banner, one after the other. S is the best, F the worst."
    >
      {current ? (
        <div className="grid gap-5 rounded-2xl bg-background-secondary p-5">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-semibold">{current.name}</p>
            <p className="text-sm! text-muted tabular-nums">
              {placed.length + 1} of {banners.length}
            </p>
          </div>
          <div className="flex min-h-10 flex-wrap items-center gap-3">
            {current.picture}
          </div>
          <div className="flex flex-wrap gap-2">
            {tiers.map((tier) => (
              <Button
                key={tier}
                isIconOnly
                variant="secondary"
                aria-label={`Put it in tier ${tier}`}
                onPress={() => setPlaced([...placed, tier])}
              >
                {tier}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <ToggleButton
            size="sm"
            isSelected={!mine}
            onChange={() => setMine(false)}
          >
            Your list
          </ToggleButton>
          <ToggleButton
            size="sm"
            isSelected={mine}
            onChange={() => setMine(true)}
          >
            My list
          </ToggleButton>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              setPlaced([]);
              setMine(false);
            }}
          >
            Start over
          </Button>
        </div>
      )}
      <div aria-live="polite" className="grid gap-1.5">
        {tiers.map((tier) => (
          <div key={tier} className="flex min-h-12 gap-1.5">
            <span
              className={`grid w-12 shrink-0 place-items-center rounded-lg font-semibold ${tierColor[tier]}`}
            >
              {tier}
            </span>
            <span className="flex flex-1 flex-wrap items-center gap-1.5 rounded-lg bg-background-secondary p-1.5">
              {placed.map(
                (_, index) =>
                  tierOf(index) === tier && (
                    <span
                      key={banners[index].name}
                      className="rounded-md bg-foreground/10 px-2.5 py-1 text-sm"
                    >
                      {banners[index].name}
                    </span>
                  ),
              )}
            </span>
          </div>
        ))}
      </div>
      {mine && (
        <ul className="mt-0! text-sm">
          {banners.map(({ name, why }) => (
            <li key={name}>
              <strong>{name}:</strong> {why}
            </li>
          ))}
        </ul>
      )}
    </TryIt>
  );
}
