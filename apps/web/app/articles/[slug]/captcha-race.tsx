"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Label,
  Meter,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import {
  BotScreen,
  PlayRound,
  newRound,
  type Kind,
  type Round,
} from "./race-rounds";
import { TryIt } from "./try-it";

/** One thing the bot does for a captcha, and how long that takes. */
type Step = {
  seconds: number;
  text: string;
  /** Works on the picture itself, rather than waiting for somebody else. */
  looks?: boolean;
  wrong?: boolean;
};

const reads: Step[] = [{ seconds: 1, text: "Reading", looks: true }];
const sorts: Step[] = [{ seconds: 4, text: "Sorting pictures", looks: true }];
const slides: Step[] = [{ seconds: 3, text: "Sliding", looks: true }];
const service: Step = {
  seconds: 30,
  text: "Waiting for a person at a solving service",
};
const missed: Step = { seconds: 1.5, text: "Wrong answer", wrong: true };

/**
 * The three levels. Where the bot's times come from is in the article: a
 * second for letters; under a second to recognise pictures, plus time to
 * click; the times GPT-5 took for ordering (31 s), counting (92 s) and
 * turning (46 s); and a solving service's 20 to 40 seconds.
 */
const levels = {
  easy: {
    name: "Easy",
    about: "Five times letters, as in the early days.",
    course: [
      ["letters", reads],
      ["letters", reads],
      ["letters", reads],
      ["letters", reads],
      ["letters", reads],
    ],
  },
  medium: {
    name: "Medium",
    about: "Pictures and puzzle pieces, as you know them.",
    course: [
      ["pictures", sorts],
      ["slider", slides],
      ["pictures", [...sorts, missed, ...sorts]],
      ["slider", slides],
      ["pictures", sorts],
    ],
  },
  hard: {
    name: "Hard",
    about: "The new kind: order, count and turn.",
    course: [
      ["order", [{ seconds: 31, text: "Asking an AI" }, missed, service]],
      ["dice", [{ seconds: 92, text: "Asking an AI" }, missed, service]],
      ["arrow", [{ seconds: 46, text: "Asking an AI" }]],
      ["order", [{ seconds: 31, text: "Asking an AI" }]],
      ["arrow", [{ seconds: 46, text: "Asking an AI" }, missed, service]],
    ],
  },
} satisfies Record<
  string,
  { name: string; about: string; course: [Kind, Step[]][] }
>;
type Level = keyof typeof levels;

const length = (steps: readonly Step[]) =>
  steps.reduce((total, step) => total + step.seconds, 0);

/** Where the bot is after some seconds: which captcha, step and how far. */
function botAt(course: readonly [Kind, Step[]][], now: number) {
  let left = now;
  for (const [index, [, steps]] of course.entries())
    for (const step of steps) {
      if (left < step.seconds)
        return { index, step, spent: left, share: left / step.seconds };
      left -= step.seconds;
    }
  return { index: course.length };
}

const time = (seconds: number) =>
  seconds < 90
    ? `${seconds.toFixed(1)} seconds`
    : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;

function verdict(level: Level, mine: number, bot: number) {
  if (level === "easy")
    return mine < bot
      ? "Faster than the bot. Are you sure you’re human?"
      : "That is why you hardly see plain letters anymore. They only hold up people.";
  if (level === "medium")
    return "Close enough. A test like this costs you about as much as the bot, and the bot doesn’t get bored.";
  return "This is the gap that new captchas live on. It is also why they get stranger and stranger.";
}

/** Five captchas against a bot, on three levels. The reader always gets to finish. */
export function CaptchaRace() {
  const [level, setLevel] = useState<Level>("easy");
  /** The same five for both. */
  const [rounds, setRounds] = useState<readonly Round[]>();
  const [now, setNow] = useState(0);
  const [solved, setSolved] = useState(0);
  const began = useRef(0);
  const { course: levelCourse, about } = levels[level];
  const course: readonly [Kind, Step[]][] = levelCourse;
  const total = course.length;
  const over = solved === total;
  const running = rounds !== undefined && !over;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () => setNow((performance.now() - began.current) / 1000),
      100,
    );
    return () => clearInterval(timer);
  }, [running]);

  const reset = () => {
    setRounds(undefined);
    setNow(0);
    setSolved(0);
  };
  const start = () => {
    reset();
    began.current = performance.now();
    setRounds(course.map(([kind]) => newRound(kind)));
  };

  const botTime = course.reduce((sum, [, steps]) => sum + length(steps), 0);
  // Once through, it starts on the next five while the reader finishes.
  const bot = botAt(course, now % botTime);
  const botSolved = Math.floor(now / botTime) * total + bot.index;
  const botRound = rounds?.[bot.index];
  const won = over && now < botTime;
  const levelNames = Object.keys(levels) as Level[];
  const next = levelNames[levelNames.indexOf(level) + 1];

  return (
    <TryIt
      title="Race a bot"
      intro="You both get the same five captchas. Whoever finishes first wins."
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <ToggleButtonGroup
          aria-label="Level"
          selectionMode="single"
          disallowEmptySelection
          size="sm"
          selectedKeys={[level]}
          onSelectionChange={(keys) => {
            const chosen = levelNames.find((name) => keys.has(name));
            if (!chosen) return;
            setLevel(chosen);
            reset();
          }}
        >
          {levelNames.map((name, index) => (
            <ToggleButton key={name} id={name}>
              {index > 0 && <ToggleButtonGroup.Separator />}
              {levels[name].name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <p className="text-sm! text-muted">{about}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="grid content-start gap-4 rounded-2xl border border-border bg-background p-4 shadow-lg sm:min-h-120 sm:p-5">
          <Meter
            value={(100 * solved) / total}
            valueLabel={`${solved} of ${total}`}
            color="accent"
          >
            <Label>You</Label>
            <Meter.Output />
            <Meter.Track>
              <Meter.Fill className="transition-[width] duration-300" />
            </Meter.Track>
          </Meter>
          {running ? (
            <>
              <p className="flex justify-between text-sm! text-muted tabular-nums">
                <span>
                  Captcha {solved + 1} of {total}
                </span>
                <span>{now.toFixed(1)} s</span>
              </p>
              <PlayRound
                key={solved}
                round={rounds[solved]}
                onSolved={() => {
                  setNow((performance.now() - began.current) / 1000);
                  setSolved(solved + 1);
                }}
              />
            </>
          ) : (
            <div className="grid justify-items-center gap-4 py-6 text-center">
              {over ? (
                <div role="status" className="grid gap-2">
                  <p className="text-2xl! font-semibold tracking-tight">
                    {won ? "You won!" : "The bot won."}
                  </p>
                  <dl className="mx-auto grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-start tabular-nums">
                    <dt className="text-muted">You</dt>
                    <dd className="font-semibold">{time(now)}</dd>
                    <dt className="text-muted">The bot</dt>
                    <dd className="font-semibold">{time(botTime)}</dd>
                  </dl>
                  <p>
                    While you solved {total}, the bot solved{" "}
                    <strong>{botSolved}</strong>.
                  </p>
                  <p className="text-pretty text-muted">
                    {verdict(level, now, botTime)}
                  </p>
                </div>
              ) : (
                <p className="text-muted">
                  {level === "easy"
                    ? "Fingers on the keyboard?"
                    : "The clock starts when you do."}
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                {over && next && (
                  <Button
                    onPress={() => {
                      setLevel(next);
                      reset();
                    }}
                  >
                    Next: {levels[next].name}
                  </Button>
                )}
                <Button
                  variant={over && next ? "tertiary" : "primary"}
                  onPress={start}
                >
                  {over ? "Race again" : "Start"}
                </Button>
              </div>
            </div>
          )}
        </div>
        <div className="grid content-start gap-4 rounded-2xl border border-border bg-background p-4 max-sm:-order-1">
          <Meter
            value={(100 * botSolved) / total}
            valueLabel={
              botSolved > total ? `${botSolved}` : `${botSolved} of ${total}`
            }
            color="danger"
          >
            <Label>The bot</Label>
            <Meter.Output />
            <Meter.Track>
              <Meter.Fill className="transition-[width] duration-300" />
            </Meter.Track>
          </Meter>
          {running && now >= botTime && (
            <p className="text-sm! font-medium">
              Finished after {time(botTime)}. It just goes on.
            </p>
          )}
          {running && botRound && bot.step ? (
            <div aria-hidden="true" className="grid gap-3">
              <div
                className={`max-sm:hidden ${bot.step.looks ? "" : "opacity-60"}`}
              >
                <BotScreen
                  key={bot.index}
                  round={botRound}
                  share={bot.step.looks ? bot.share : bot.step.wrong ? 1 : 0}
                />
              </div>
              <p
                className={`text-sm! tabular-nums ${bot.step.wrong ? "font-medium text-danger" : "text-muted"}`}
              >
                {bot.step.text}
                {!bot.step.looks &&
                  !bot.step.wrong &&
                  `, ${Math.floor(bot.spent)} s`}
              </p>
            </div>
          ) : (
            <p className="text-sm! text-muted">
              {over ? "It would go on all night." : "Waiting for you."}
            </p>
          )}
        </div>
      </div>
    </TryIt>
  );
}
