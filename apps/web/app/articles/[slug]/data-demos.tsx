"use client";

import { useState } from "react";
import {
  Button,
  Label,
  Meter,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import data from "../../../content/articles/demo-data.json";
import { TryIt } from "./try-it";

/** Cookies stored and outside domains contacted in one visit. */
type Visit = readonly number[];
type Site = { site: string; before: Visit; reject?: Visit; accept: Visit };

const groups: Record<"rejectable" | "payOrOkay", readonly Site[]> = data;

/** One small shape per thing counted. */
function Pile({
  count,
  name,
  shape,
}: {
  count: number;
  name: string;
  shape: "cookie" | "server";
}) {
  return (
    <div className="grid content-start gap-3">
      <p>
        <strong className="text-3xl tracking-tight tabular-nums">
          {count}
        </strong>{" "}
        <span className="text-muted">{name}</span>
      </p>
      <div aria-hidden="true" className="flex flex-wrap gap-1.5">
        {Array.from({ length: count }, (_, index) => (
          <svg
            key={index}
            viewBox="0 0 20 20"
            className={`size-5 ${shape === "cookie" ? "fill-warning" : "fill-accent"}`}
          >
            {shape === "cookie" ? (
              <>
                <path d="M11 1a9 9 0 1 0 8 9.5 4 4 0 0 1-4.5-4A4 4 0 0 1 11 1Z" />
                <g className="fill-background/60">
                  <circle cx={7} cy={7} r={1.4} />
                  <circle cx={8} cy={13} r={1.5} />
                  <circle cx={13} cy={12.5} r={1.2} />
                </g>
              </>
            ) : (
              <>
                <rect x={2} y={3} width={16} height={6} rx={2} />
                <rect x={2} y={11} width={16} height={6} rx={2} />
              </>
            )}
          </svg>
        ))}
      </div>
    </div>
  );
}

/** Press a real site's banner button and see what our scan saw next. */
export function PressTheButton({ sites }: { sites: keyof typeof groups }) {
  const list = groups[sites];
  const [site, setSite] = useState(list[0]);
  const [choice, setChoice] = useState<"before" | "reject" | "accept">(
    "before",
  );
  const [cookies, domains] = site[choice] ?? site.before;
  return (
    <TryIt
      title="Press the button yourself"
      intro="Pick a website, then a button. You see what we measured there."
    >
      <div role="group" aria-label="Website" className="flex flex-wrap gap-2">
        {list.map((other) => (
          <ToggleButton
            key={other.site}
            size="sm"
            isSelected={other === site}
            onChange={() => {
              setSite(other);
              setChoice("before");
            }}
          >
            {other.site}
          </ToggleButton>
        ))}
      </div>
      <div className="grid gap-6 rounded-2xl bg-background-secondary p-5">
        <div className="grid min-h-56 gap-6 sm:grid-cols-2">
          <Pile count={cookies} name="cookies" shape="cookie" />
          <Pile count={domains} name="outside domains" shape="server" />
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-separator pt-5">
          {site.reject && (
            <Button
              variant={choice === "reject" ? "primary" : "secondary"}
              onPress={() => setChoice("reject")}
            >
              Reject all
            </Button>
          )}
          <Button
            variant={choice === "accept" ? "primary" : "secondary"}
            onPress={() => setChoice("accept")}
          >
            {site.reject ? "Accept all" : "Okay"}
          </Button>
          {choice !== "before" && (
            <Button variant="ghost" onPress={() => setChoice("before")}>
              Start over
            </Button>
          )}
        </div>
      </div>
      <p aria-live="polite" className="text-muted">
        {choice === "before"
          ? "You have only opened the page. This is already there."
          : choice === "reject"
            ? cookies > site.before[0]
              ? `${cookies - site.before[0]} more than before your “no”, often including the one that remembers it.`
              : "Your “no” added nothing. It took nothing away either."
            : `${site.accept[0] - site.before[0]} more cookies than a second ago.`}
      </p>
    </TryIt>
  );
}

/** Pick the sites of a day and see which companies were there for all of it. */
export function YourDay() {
  const [visited, setVisited] = useState<readonly string[]>([]);
  const seen = new Map<string, number>();
  for (const { site, companies } of data.day)
    if (visited.includes(site))
      for (const company of companies)
        seen.set(company, (seen.get(company) ?? 0) + 1);
  const top = [...seen].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <TryIt
      title="Plan your day on the web"
      intro="Tap the websites you would open, and accept everything. Who comes along?"
    >
      <div role="group" aria-label="Websites" className="flex flex-wrap gap-2">
        {data.day.map(({ site }) => (
          <ToggleButton
            key={site}
            size="sm"
            isSelected={visited.includes(site)}
            onChange={(selected) =>
              setVisited(
                selected
                  ? [...visited, site]
                  : visited.filter((other) => other !== site),
              )
            }
          >
            {site}
          </ToggleButton>
        ))}
      </div>
      <div aria-live="polite" className="grid min-h-40 content-start gap-4">
        {visited.length === 0 ? (
          <p className="text-muted">Nobody knows you yet.</p>
        ) : (
          top.map(([company, count]) => (
            <Meter
              key={company}
              value={(100 * count) / visited.length}
              valueLabel={`${count} of ${visited.length}`}
            >
              <Label>{company}</Label>
              <Meter.Output />
              <Meter.Track>
                <Meter.Fill className="transition-[width] duration-500" />
              </Meter.Track>
            </Meter>
          ))
        )}
      </div>
    </TryIt>
  );
}

const pages = {
  shop: { name: "Shoe shop", note: "looked at red running shoes" },
  weather: { name: "Weather", note: "checked the weather" },
  news: { name: "News", note: "read an article about knee pain" },
} as const;
type Page = keyof typeof pages;

/** Shows how one number turns separate visits into a profile. */
export function AdNumber() {
  const [mode, setMode] = useState<"allowed" | "blocked">("allowed");
  const [visits, setVisits] = useState<readonly Page[]>([]);
  const codes = ["4F7A", "B03C", "91E2", "D5A8", "27FB", "C64D"];
  const last = visits.at(-1);
  const knowsShoes = mode === "allowed" && visits.includes("shop");
  return (
    <TryIt
      title="Be the shopper, watch the ad company"
      intro="Visit the shoe shop first, then the weather site. Then block the number and try again."
    >
      <ToggleButtonGroup
        aria-label="Advertising ID"
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        selectedKeys={[mode]}
        onSelectionChange={(keys) => {
          setMode(keys.has("blocked") ? "blocked" : "allowed");
          setVisits([]);
        }}
      >
        <ToggleButton id="allowed">Number allowed</ToggleButton>
        <ToggleButton id="blocked">
          <ToggleButtonGroup.Separator />
          Number blocked
        </ToggleButton>
      </ToggleButtonGroup>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(pages) as Page[]).map((page) => (
          <Button
            key={page}
            variant="secondary"
            isDisabled={visits.length >= codes.length}
            onPress={() => setVisits([...visits, page])}
          >
            Open {pages[page].name.toLowerCase()}
          </Button>
        ))}
        {visits.length > 0 && (
          <Button variant="ghost" onPress={() => setVisits([])}>
            Start over
          </Button>
        )}
      </div>
      <div aria-live="polite" className="grid gap-4 sm:grid-cols-2">
        <div className="grid min-h-44 content-start gap-3 rounded-2xl bg-background-secondary p-4">
          <p className="text-sm! text-muted">
            {last ? pages[last].name : "Your screen"}
          </p>
          {last ? (
            <div className="rounded-xl border border-dashed border-border p-4">
              <p className="text-xs! text-muted">Advertisement</p>
              <p className="font-semibold">
                {knowsShoes && last !== "shop"
                  ? "Still thinking about those red running shoes?"
                  : "Car insurance from €9 a month"}
              </p>
            </div>
          ) : (
            <p className="text-muted">Open a page.</p>
          )}
        </div>
        <div className="grid min-h-44 content-start gap-3 rounded-2xl bg-background-secondary p-4">
          <p className="text-sm! text-muted">The ad company’s notebook</p>
          {visits.length === 0 ? (
            <p className="text-muted">Empty.</p>
          ) : (
            <ul className="mt-0! list-none! space-y-2 pl-0! text-sm">
              {visits.map((page, index) => (
                <li key={index} className="mt-0!">
                  <strong className="tabular-nums">
                    {codes[mode === "allowed" ? 0 : index]}
                  </strong>{" "}
                  {pages[page].note}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p aria-live="polite" className="text-muted">
        {visits.length < 2
          ? ""
          : mode === "allowed"
            ? "One number, so all of it belongs to the same person. Nobody needed your name."
            : "A new number every time. The company saw the same visits, but can’t tell that they were yours."}
      </p>
    </TryIt>
  );
}
