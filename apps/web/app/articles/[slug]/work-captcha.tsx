"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Label, Meter, Slider } from "@heroui/react";
import { CaptchaBox } from "./captcha-box";
import { hashStart } from "./proof-of-work";

const cells = 20;
const visits = 1_000_000;

type Search = {
  /** The first bits of the hash tried last. */
  bits: string;
  tries: number;
  /** The most zeros any try had at its start. */
  best: number;
  /** Time spent calculating, without the pauses for the picture. */
  ms: number;
  found: boolean;
};

const duration = (ms: number) => {
  const hours = ms / 3_600_000;
  return hours < 1
    ? `${Math.max(1, Math.round(hours * 60))} minutes`
    : hours < 48
      ? `${Math.round(hours)} hours`
      : `${Math.round(hours / 24)} days`;
};

/** The search for a hash with enough zeros, slowed down to be watched. */
export function WorkCaptcha() {
  const [bits, setBits] = useState(12);
  const [search, setSearch] = useState<Search>();
  const [bot, setBot] = useState(0);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  const working = search !== undefined && !search.found;

  const start = async () => {
    const mine = ++run.current;
    const frame = () => new Promise(requestAnimationFrame);
    const seed = crypto.randomUUID();
    // An average search takes about two seconds on screen.
    const batch = Math.ceil(2 ** bits / 120);
    const state = { bits: "", tries: 0, best: 0, ms: 0, found: false };
    setBot(0);
    while (!state.found) {
      const began = performance.now();
      const hashes = await Promise.all(
        Array.from({ length: batch }, (_, index) =>
          hashStart(seed + (state.tries + index)),
        ),
      );
      const zeros = hashes.map(Math.clz32);
      const hit = zeros.findIndex((count) => count >= bits);
      const last = hit < 0 ? batch - 1 : hit;
      state.ms += ((performance.now() - began) * (last + 1)) / batch;
      state.tries += last + 1;
      state.best = Math.max(state.best, ...zeros.slice(0, last + 1));
      state.bits = hashes[last].toString(2).padStart(32, "0").slice(0, cells);
      state.found = hit >= 0;
      if (run.current !== mine) return;
      setSearch({ ...state });
      await frame();
    }
    // The bot starts its million visits now, at the speed just measured.
    const began = performance.now();
    while (run.current === mine) {
      setBot(
        Math.min(
          visits,
          Math.floor((performance.now() - began) / Math.max(state.ms, 0.1)),
        ),
      );
      await frame();
    }
  };

  return (
    <CaptchaBox
      title="Let your computer do the work"
      intro="Your computer has to find a number whose code starts with enough zeros. There is no trick. It can only guess."
      verdict={search?.found ? "passed" : "open"}
      actions={
        <Button size="sm" isDisabled={working} onPress={start}>
          {working ? "Searching…" : search ? "Search again" : "Start"}
        </Button>
      }
      note={
        search?.found && (
          <>
            That was slow motion. One visit costs you and the bot exactly the
            same, and neither of you would notice. The bot just doesn’t want
            one.
          </>
        )
      }
    >
      <div
        role="img"
        aria-label={`A code that has to start with ${bits} zeros`}
        className="grid grid-cols-10 gap-1 font-mono text-sm font-semibold tabular-nums sm:text-base"
      >
        {Array.from({ length: cells }, (_, index) => {
          const bit = search?.bits[index];
          const leading = search
            ? !search.bits.slice(0, index + 1).includes("1")
            : false;
          return (
            <span
              key={index}
              className={`grid aspect-square place-items-center rounded-md border ${
                index < bits ? "border-foreground/40" : "border-transparent"
              } ${
                leading && index < bits
                  ? "bg-success text-success-foreground"
                  : index < bits
                    ? "bg-foreground/10"
                    : "bg-foreground/3 text-muted"
              }`}
            >
              {bit ?? (index < bits ? "0" : "?")}
            </span>
          );
        })}
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted">Tries</dt>
          <dd className="text-xl font-semibold tabular-nums">
            {(search?.tries ?? 0).toLocaleString("en")}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Most zeros so far</dt>
          <dd className="text-xl font-semibold tabular-nums">
            {Math.min(search?.best ?? 0, bits)} of {bits}
          </dd>
        </div>
      </dl>
      <Slider
        value={bits}
        minValue={6}
        maxValue={16}
        isDisabled={working}
        onChange={(value) => {
          run.current++;
          setBits(Number(value));
          setSearch(undefined);
        }}
      >
        <Label>Zeros needed</Label>
        <Slider.Output>
          {bits}, about {(2 ** bits).toLocaleString("en")} tries
        </Slider.Output>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      {search?.found && (
        <div className="grid gap-5 border-t border-separator pt-4">
          <div className="grid gap-2">
            <p className="text-sm! font-medium">For one visit</p>
            <dl className="grid grid-cols-2 gap-3">
              {["You", "The bot"].map((who) => (
                <div
                  key={who}
                  className="rounded-xl bg-foreground/5 px-3 py-2 text-sm"
                >
                  <dt className="text-muted">{who}</dt>
                  <dd className="text-xl font-semibold tabular-nums">
                    {Math.max(1, Math.round(search.ms)).toLocaleString("en")} ms
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid gap-2">
            <Meter
              value={(100 * bot) / visits}
              valueLabel={`${bot.toLocaleString("en")} of ${visits.toLocaleString("en")}`}
              color="danger"
            >
              <Label>For the bot’s million visits</Label>
              <Meter.Output className="tabular-nums" />
              <Meter.Track>
                <Meter.Fill />
              </Meter.Track>
            </Meter>
            <p className="text-sm! text-muted">
              About {duration(search.ms * (visits - bot))} to go. You were done
              after the first one.
            </p>
          </div>
        </div>
      )}
    </CaptchaBox>
  );
}
