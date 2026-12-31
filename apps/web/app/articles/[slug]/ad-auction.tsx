"use client";

import { useEffect, useState } from "react";
import { Button, Switch } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

/** What a made-up bidder pays for a view, in thousandths of a euro. */
type Bidder = {
  name: string;
  base: number;
  /** What it adds when it knows you looked at shoes yesterday. */
  known?: number;
  why: string;
  whyKnown?: string;
};
const bidders: readonly Bidder[] = [
  {
    name: "Shoe shop",
    base: 0.4,
    known: 7.8,
    why: "Somebody reads the news. Fine.",
    whyKnown: "You looked at our boots yesterday. You again!",
  },
  {
    name: "Travel site",
    base: 0.6,
    known: 2.1,
    why: "A news page. People there travel, too.",
    whyKnown: "Large city, new phone. Probably has money for a trip.",
  },
  {
    name: "Bank",
    base: 0.9,
    why: "The article is about money. That suits us.",
  },
  {
    name: "Mobile game",
    base: 0.3,
    known: 0.2,
    why: "We take what is cheap.",
    whyKnown: "Doesn’t play games. Not worth much to us.",
  },
];

const price = (thousandths: number) => `${(thousandths / 10).toFixed(2)} ct`;

/** Runs the auction behind one ad in slow motion, with and without a profile. */
export function AdAuction() {
  const [profile, setProfile] = useState(true);
  /** Undefined before the start, then the number of bids in. */
  const [bids, setBids] = useState<number>();
  const running = bids !== undefined && bids < bidders.length;
  const over = bids === bidders.length;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setBids(bids + 1), bids ? 700 : 1400);
    return () => clearTimeout(timer);
  }, [running, bids]);

  const offers = bidders.map(({ name, base, known, why, whyKnown }) => ({
    name,
    offer: profile && known !== undefined ? known : base,
    why: (profile && whyKnown) || why,
  }));
  const best = Math.max(...offers.map(({ offer }) => offer));
  const winner = offers.find(({ offer }) => offer === best);

  return (
    <TryIt
      title="Sell one look at an ad"
      intro="You open a news article. There is room for one ad, and four made-up companies want it. Really, all of this happens before the page has finished loading."
    >
      <Switch
        isSelected={profile}
        isDisabled={running}
        onChange={(on) => {
          setProfile(on);
          setBids(undefined);
        }}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          The bidders may know who you are
        </Switch.Content>
      </Switch>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-2 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">What is sent to all of them</p>
          <Findings
            rows={[
              ["Page", "news.example/rent-prices"],
              ["Ad space", "300 × 250"],
              ["Place", profile ? "Hamburg, 20095" : "Germany"],
              ["Device", profile ? "Pixel, Android 16" : "A phone"],
              ["Your number", profile ? "7f3a-91c2" : "–"],
            ]}
          />
        </div>
        <div className="grid content-start gap-2 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">The bids</p>
          <ul className="mt-0! grid list-none! gap-2 pl-0! [&>li]:mt-0!">
            {offers.map(({ name, offer, why }, index) => {
              const shown = bids !== undefined && index < bids;
              const won = over && offer === best;
              return (
                <li
                  key={name}
                  className={`rounded-xl border px-3 py-2 ${won ? "border-success bg-success/10" : "border-separator"}`}
                >
                  <p className="flex justify-between gap-3 text-sm!">
                    <span className="font-medium">{name}</span>
                    <span className="font-semibold tabular-nums">
                      {shown ? price(offer) : running ? "…" : "–"}
                    </span>
                  </p>
                  <p className="min-h-8 text-xs! text-muted">
                    {shown ? why : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <Button
        className="justify-self-start"
        isDisabled={running}
        onPress={() => setBids(0)}
      >
        {over ? "Again" : "Open the page"}
      </Button>
      <p aria-live="polite" className="text-muted">
        {over &&
          (profile
            ? `The ${winner?.name.toLowerCase()} wins and follows you around once more. The other three got your data as well, and they didn’t even pay. Now switch the profile off.`
            : `The ${winner?.name.toLowerCase()} wins, because its ad suits the article. You still see an ad, and the website still earns something. But it earns less, and that is what the argument is about.`)}
      </p>
    </TryIt>
  );
}
