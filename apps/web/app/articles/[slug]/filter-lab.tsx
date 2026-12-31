"use client";

import { useState } from "react";
import { Switch } from "@heroui/react";
import { TryIt } from "./try-it";

const rules = [
  {
    id: "ads",
    rule: "||ads.example^",
    means: "Block everything from ads.example",
  },
  {
    id: "stats",
    rule: "||stats.example^",
    means: "Block everything from stats.example",
  },
  {
    id: "hide",
    rule: "news.example##.newsletter",
    means: "Hide the newsletter box on news.example",
  },
  {
    id: "allow",
    rule: "@@||ads.example^",
    means: "Exception: let ads.example through after all",
  },
] as const;
type Rule = (typeof rules)[number]["id"];

/** One line of the network log: an address and whether it was asked. */
function Request({ address, blocked }: { address: string; blocked: boolean }) {
  return (
    <li className="flex justify-between gap-4">
      <span className="font-mono text-sm">{address}</span>
      <span
        className={
          "text-sm font-medium " + (blocked ? "text-danger" : "text-success")
        }
      >
        {blocked ? "blocked" : "loaded"}
      </span>
    </li>
  );
}

/** Four real filter rules to switch on, and what they do to a page. */
export function FilterLab() {
  const [active, setActive] = useState<ReadonlySet<Rule>>(new Set());
  const ads = active.has("ads") && !active.has("allow");
  const stats = active.has("stats");
  const hidden = active.has("hide");
  const toggle = (id: Rule, on: boolean) =>
    setActive((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <TryIt
      title="Build your own filter list"
      intro="Four rules, written the way real lists write them. Switch them on and watch the page."
    >
      <div className="grid gap-4">
        {rules.map(({ id, rule, means }) => (
          <Switch
            key={id}
            isSelected={active.has(id)}
            onChange={(on) => toggle(id, on)}
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="grid">
                <span className="font-mono text-sm wrap-anywhere">{rule}</span>
                <span className="text-sm font-normal text-muted">{means}</span>
              </span>
            </Switch.Content>
          </Switch>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div
          aria-hidden="true"
          className="grid min-h-56 content-start gap-3 rounded-2xl border border-border bg-background p-4"
        >
          <span className="text-sm text-muted">news.example</span>
          {!ads && (
            <span className="grid h-14 place-items-center rounded-lg bg-danger/20 text-sm font-semibold">
              Shoes! Shoes! Shoes!
            </span>
          )}
          <span className="grid gap-2">
            <span className="h-2 rounded-full bg-foreground/20" />
            <span className="h-2 rounded-full bg-foreground/20" />
            <span className="h-2 w-2/3 rounded-full bg-foreground/20" />
          </span>
          {!hidden && (
            <span className="grid h-14 place-items-center rounded-lg bg-accent/20 text-sm font-semibold">
              Get our newsletter
            </span>
          )}
        </div>
        <ul className="m-0! grid content-start gap-2 rounded-2xl border border-border bg-background p-4">
          <Request address="news.example" blocked={false} />
          <Request address="ads.example" blocked={ads} />
          <Request address="stats.example" blocked={stats} />
        </ul>
      </div>
      <p aria-live="polite" className="text-muted">
        {active.has("allow") && active.has("ads")
          ? "The exception wins. That is how a blocker lets a site you like keep its ads."
          : hidden && (ads || stats)
            ? "One rule stops a request, the other only covers something up. Most lists do both."
            : hidden
              ? "The newsletter box is hidden, but nothing was blocked: it came with the page and is only covered up."
              : ads
                ? "The ad never arrives, so its company doesn’t learn that you are here."
                : stats
                  ? "The page looks the same. Trackers are usually invisible, so you only notice in the list."
                  : "No rules, no blocking. Everything is loaded."}
      </p>
    </TryIt>
  );
}
