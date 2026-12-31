"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Button,
  Input,
  Description,
  Label,
  Meter,
  Slider,
  Switch,
  ToggleButton,
} from "@heroui/react";
import { CaptchaBox, WatchBot, useReplay, type Verdict } from "./captcha-box";
import {
  Landscape,
  PuzzlePicture,
  ThingTile,
  things,
  type Thing,
} from "./captcha-pictures";
import { TryIt } from "./try-it";

const letters = "ABCDEFGHJKLMNPRSTUVWXYZ";
/** Letters that don't look alike; the first round is fixed for the server. */
export const randomLetters = (count: number) =>
  Array.from(
    { length: count },
    () => letters[Math.floor(Math.random() * letters.length)],
  ).join("");

/** A row of distorted letters; `read` of them are framed as recognised. */
export function WobblyLetters({
  word,
  distortion,
  read = 0,
}: {
  word: string;
  distortion: number;
  read?: number;
}) {
  const id = useId();
  const step = 270 / word.length;
  const seed = word.charCodeAt(0) + word.charCodeAt(1);
  return (
    <svg
      viewBox="0 0 320 110"
      role="img"
      aria-label={`${word.length} distorted letters`}
      className="w-full rounded-xl bg-foreground/5"
    >
      <filter id={id} x="-10%" y="-20%" width="120%" height="140%">
        <feTurbulence baseFrequency="0.02 0.035" numOctaves="2" seed={seed} />
        <feDisplacementMap in="SourceGraphic" scale={distortion} />
      </filter>
      <g filter={`url(#${id})`}>
        {[...word].map((letter, index) => {
          const x = 25 + step * (index + 0.5);
          return (
            <text
              key={index}
              x={x}
              y={74}
              fontSize={50}
              fontWeight={700}
              textAnchor="middle"
              transform={`rotate(${((index * 37 + seed * 11) % 40) - 20} ${x} 58)`}
              className="fill-foreground"
            >
              {letter}
            </text>
          );
        })}
        <path
          d="M10 70Q90 20 160 62T310 44M14 40Q120 92 306 72"
          strokeWidth={2.5}
          className="fill-none stroke-foreground/50"
        />
      </g>
      {[...word].slice(0, read).map((_, index) => (
        <rect
          key={index}
          x={25 + step * index + 3}
          y={24}
          width={step - 6}
          height={64}
          rx={6}
          strokeWidth={2}
          className="fill-danger/10 stroke-danger"
        />
      ))}
    </svg>
  );
}

/** Wobbly letters whose distortion the reader controls. */
export function LetterCaptcha() {
  const [word, setWord] = useState("HAVEN");
  const [distortion, setDistortion] = useState(14);
  const [typed, setTyped] = useState("");
  const [read, setRead] = useState(0);
  const { playing, play } = useReplay();
  const full = typed.length >= word.length;
  const verdict: Verdict = !full
    ? "open"
    : typed !== word
      ? "failed"
      : read
        ? "bot"
        : "passed";
  const renew = () => {
    setWord(randomLetters(5));
    setTyped("");
    setRead(0);
  };
  return (
    <CaptchaBox
      title="Read the letters"
      intro="Type what you see. Then turn up the distortion until you give up."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={renew}
          >
            New letters
          </Button>
          <WatchBot
            isDisabled={playing || read > 0}
            onPress={() => {
              setTyped("");
              play(
                [...word].map((_, index) => [
                  150,
                  () => {
                    setRead(index + 1);
                    setTyped(word.slice(0, index + 1));
                  },
                ]),
              );
            }}
          />
        </>
      }
      note={
        verdict === "bot"
          ? "Three quarters of a second. It cuts the picture into letters and compares each one with thousands it has seen before."
          : verdict === "passed"
            ? "Correct. Now watch how long a bot takes."
            : verdict === "failed"
              ? "You have just failed to prove that you are human. Happens to everybody."
              : undefined
      }
    >
      <WobblyLetters word={word} distortion={distortion} read={read} />
      <Input
        aria-label="The letters you see"
        placeholder="Type the letters"
        autoComplete="off"
        spellCheck={false}
        maxLength={word.length}
        className="w-full text-center tracking-[0.3em] uppercase placeholder:tracking-normal placeholder:normal-case"
        value={typed}
        readOnly={playing}
        onChange={(event) => {
          setRead(0);
          setTyped(event.target.value.toUpperCase());
        }}
      />
      <Slider
        value={distortion}
        minValue={0}
        maxValue={90}
        onChange={(value) => setDistortion(Number(value))}
      >
        <Label>Distortion</Label>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
    </CaptchaBox>
  );
}

const numbers = ["two", "three", "four", "five", "six", "seven", "eight"];

/** A small sum, half in words. */
export function SumCaptcha() {
  const [[a, b], setSum] = useState([5, 4]);
  const [typed, setTyped] = useState("");
  const [bot, setBot] = useState(false);
  const { playing, play } = useReplay();
  const answer = String(a + 2 + b);
  const verdict: Verdict =
    typed.length < answer.length
      ? "open"
      : typed === answer
        ? bot
          ? "bot"
          : "passed"
        : "failed";
  return (
    <CaptchaBox
      title="Solve the sum"
      intro="The smallest captcha of all. You still find it in comment forms."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={() => {
              setSum([
                Math.floor(Math.random() * numbers.length),
                2 + Math.floor(Math.random() * 7),
              ]);
              setTyped("");
              setBot(false);
            }}
          >
            New sum
          </Button>
          <WatchBot
            isDisabled={playing}
            onPress={() => {
              setTyped("");
              setBot(true);
              void play([[250, () => setTyped(answer)]]);
            }}
          />
        </>
      }
      note={
        verdict === "bot"
          ? "A quarter of a second, and most of that is for show. The sum is plain text in the page, so there is nothing to recognise."
          : verdict === "passed" &&
            "Correct. And a computer, of all things, is supposed to fail at this."
      }
    >
      <label className="flex items-center justify-center gap-3 py-3 text-2xl font-semibold tracking-tight">
        {numbers[a]} + {b} =
        <Input
          aria-label="Result"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          className="w-20 text-center"
          value={typed}
          readOnly={playing}
          onChange={(event) => {
            setBot(false);
            setTyped(event.target.value.replace(/\D/g, ""));
          }}
        />
      </label>
    </CaptchaBox>
  );
}

/** A voice on this device; others would send the text to the browser's maker. */
async function localVoice() {
  const speech = window.speechSynthesis;
  if (!speech) return;
  // Some browsers only load the list once somebody asks for it.
  if (!speech.getVoices().length)
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 1000);
      speech.addEventListener(
        "voiceschanged",
        () => {
          clearTimeout(timer);
          done();
        },
        { once: true },
      );
    });
  const voices = speech.getVoices().filter((voice) => voice.localService);
  return voices.find(({ lang }) => lang.startsWith("en")) ?? voices[0];
}

function playNoise(audio: AudioContext) {
  const noise = audio.createBufferSource();
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let at = 0; at < samples.length; at++)
    samples[at] = Math.random() * 2 - 1;
  noise.buffer = buffer;
  noise.loop = true;
  const volume = audio.createGain();
  volume.gain.value = 0.05;
  noise.connect(volume).connect(audio.destination);
  noise.start();
}

/** As many beeps as each digit says; returns the tone, which ends with them. */
function playBeeps(audio: AudioContext, digits: string) {
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.value = 620;
  volume.gain.value = 0;
  let at = audio.currentTime + 0.4;
  for (const digit of digits) {
    for (let beep = 0; beep < Number(digit); beep++) {
      volume.gain.setTargetAtTime(0.25, at, 0.005);
      volume.gain.setTargetAtTime(0, at + 0.11, 0.01);
      at += 0.26;
    }
    at += 0.75;
  }
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(at);
  return tone;
}

/** Digits read aloud over noise. */
export function SoundCaptcha() {
  const [digits, setDigits] = useState("4719");
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"ready" | "playing">("ready");
  /** Without a voice on the device, the digits are beeped. */
  const [beeps, setBeeps] = useState(false);
  const [bot, setBot] = useState(false);
  const { playing: botPlaying, play } = useReplay();
  const busy = state === "playing" || botPlaying;
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const verdict: Verdict =
    typed.length < digits.length
      ? "open"
      : typed === digits
        ? bot
          ? "bot"
          : "passed"
        : "failed";

  const listen = async () => {
    setState("playing");
    const audio = new AudioContext();
    stop.current = () => {
      window.speechSynthesis?.cancel();
      if (audio.state !== "closed") void audio.close();
    };
    const done = () => {
      stop.current?.();
      setState("ready");
    };
    const voice = await localVoice();
    if (audio.state === "closed") return;
    setBeeps(!voice);
    playNoise(audio);
    if (!voice) {
      playBeeps(audio, digits).onended = done;
      return;
    }
    const speech = new SpeechSynthesisUtterance([...digits].join(", "));
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.7;
    speech.onend = speech.onerror = done;
    window.speechSynthesis.speak(speech);
  };
  return (
    <CaptchaBox
      title="Listen and type"
      intro="Turn your sound on. You will hear four digits and some noise."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={busy}
            onPress={() => {
              // No zero: it couldn't be beeped.
              setDigits(
                Array.from({ length: 4 }, () =>
                  Math.ceil(Math.random() * 9),
                ).join(""),
              );
              setTyped("");
              setBot(false);
            }}
          >
            New digits
          </Button>
          <WatchBot
            isDisabled={busy}
            onPress={() => {
              setTyped("");
              setBot(true);
              void play(
                [...digits].map((_, index) => [
                  400,
                  () => setTyped(digits.slice(0, index + 1)),
                ]),
              );
            }}
          />
        </>
      }
      note={
        verdict === "bot"
          ? "It doesn’t even need to play the sound. It hands the file to a program that turns speech into text, and types what comes back."
          : verdict === "passed"
            ? "Correct. Programs that turn speech into text can do that too."
            : verdict === "failed"
              ? "Not quite. Imagine this were the only way in for you."
              : beeps
                ? "Your browser has no voice installed, so you get beeps. Count them: four groups, one for each digit."
                : undefined
      }
    >
      <div className="flex items-center gap-4 rounded-xl bg-foreground/5 p-4">
        <Button
          isIconOnly
          variant="primary"
          aria-label="Play the digits"
          isDisabled={busy}
          onPress={() => void listen()}
        >
          <svg viewBox="0 0 16 16" className="m-0! size-4 fill-current">
            <path d="M4 2.500v11l9-5.500Z" />
          </svg>
        </Button>
        <div aria-hidden="true" className="flex h-10 flex-1 items-center gap-1">
          {Array.from({ length: 32 }, (_, bar) => (
            <span
              key={bar}
              style={{
                height: `${20 + ((bar * 47) % 71)}%`,
                animationDelay: `${(bar * 83) % 700}ms`,
              }}
              className={`flex-1 rounded-full ${state === "playing" ? "animate-pulse bg-accent" : "bg-foreground/25"}`}
            />
          ))}
        </div>
      </div>
      <Input
        aria-label="The digits you hear"
        placeholder="Type the digits"
        inputMode="numeric"
        autoComplete="off"
        maxLength={digits.length}
        className="w-full text-center tracking-[0.3em] placeholder:tracking-normal"
        value={typed}
        readOnly={botPlaying}
        onChange={(event) => {
          setBot(false);
          setTyped(event.target.value.replace(/\D/g, ""));
        }}
      />
    </CaptchaBox>
  );
}

/** One picture cut into nine squares; the bicycle covers the lower six. */
function Street() {
  return (
    <>
      <rect width={300} height={300} fill="#b9d2f6" />
      <circle cx={48} cy={48} r={22} fill="#ffe08a" />
      <path
        d="M0 190V92h52v98M122 190V62h54v128M176 190V100h30v90M236 190v-76h64v76"
        fill="#8fa3c4"
      />
      <path
        d="M12 104h10v12H12zM32 104h10v12H32zM12 128h10v12H12zM32 128h10v12H32zM132 76h12v14h-12zM154 76h12v14h-12zM132 104h12v14h-12zM154 104h12v14h-12zM250 128h12v14h-12zM274 128h12v14h-12z"
        fill="#eaf2ff"
      />
      <rect y={186} width={300} height={114} fill="#77839b" />
      <path d="M0 186h300v12H0z" fill="#c9d1de" />
      <path
        d="M10 282h50M120 282h50M230 282h50"
        stroke="#fff"
        strokeWidth={5}
        opacity={0.7}
      />
      <g
        fill="none"
        stroke="#1d2338"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx={88} cy={214} r={46} />
        <circle cx={214} cy={214} r={46} />
        <path d="M88 214l34-70h70l-46 70ZM122 144l24 70M112 126l10 18M98 126h30M214 214l-26-94 28-26" />
      </g>
    </>
  );
}

const bicycle = [3, 4, 5, 6, 7, 8];
/** How sure the bot in the demo is about each square. */
const sure = [2, 9, 48, 93, 97, 96, 99, 98, 99];

/** "Select all squares with a bicycle", including the square nobody is sure of. */
export function PictureCaptcha() {
  const [picked, setPicked] = useState<readonly number[]>([]);
  const [verdict, setVerdict] = useState<Verdict>("open");
  const [seen, setSeen] = useState(0);
  const { playing, play } = useReplay();
  const right =
    bicycle.every((tile) => picked.includes(tile)) &&
    !picked.includes(0) &&
    !picked.includes(1);
  const reset = () => {
    setPicked([]);
    setSeen(0);
    setVerdict("open");
  };
  return (
    <CaptchaBox
      title="Select all squares with a bicycle"
      intro="You know this one. Take your time with the top right corner."
      verdict={verdict}
      actions={
        <>
          <WatchBot
            isDisabled={playing}
            onPress={() => {
              reset();
              play([
                ...sure.map(
                  (_, tile) => [230, () => setSeen(tile + 1)] as const,
                ),
                [500, () => setPicked(bicycle)],
                [500, () => setVerdict("bot")],
              ]);
            }}
          />
          <Button
            size="sm"
            isDisabled={playing || !picked.length}
            onPress={() => {
              setSeen(0);
              setVerdict(right ? "passed" : "failed");
            }}
          >
            Verify
          </Button>
        </>
      }
      note={
        verdict === "bot"
          ? "It looks at each square on its own and says how sure it is. It isn’t sure about the top right corner either."
          : verdict === "passed"
            ? picked.includes(2)
              ? "You counted the tip of the handlebar in the top right. Somebody else wouldn’t have, and that is the trouble with these."
              : "You left out the tip of the handlebar in the top right. Look again: it is there. Does it count? A real check wouldn’t tell you."
            : verdict === "failed"
              ? "The bicycle covers more squares than it seems, and none of the empty ones."
              : undefined
      }
    >
      <div className="grid grid-cols-3 gap-1">
        {Array.from({ length: 9 }, (_, tile) => (
          <PictureTile
            key={tile}
            label={`Square ${tile + 1}`}
            picked={picked.includes(tile)}
            locked={playing}
            onChange={() => {
              setSeen(0);
              setVerdict("open");
              setPicked(toggled(picked, tile));
            }}
          >
            <svg
              viewBox={`${(tile % 3) * 100} ${Math.floor(tile / 3) * 100} 100 100`}
              className="size-full"
            >
              <Street />
            </svg>
            {tile < seen && (
              <span
                className={`absolute inset-x-1 bottom-1 rounded px-1 py-0.5 text-xs font-semibold tabular-nums ${sure[tile] > 50 ? "bg-danger text-danger-foreground" : "bg-black/60 text-white"}`}
              >
                bicycle {sure[tile]}%
              </span>
            )}
          </PictureTile>
        ))}
      </div>
    </CaptchaBox>
  );
}

const toggled = (list: readonly number[], item: number) =>
  list.includes(item)
    ? list.filter((other) => other !== item)
    : [...list, item];

/** A square of a picture captcha that shrinks and gets a tick when picked. */
export function PictureTile({
  label,
  picked,
  locked,
  onChange,
  children,
}: {
  label: string;
  picked: boolean;
  locked?: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <ToggleButton
      aria-label={label}
      isSelected={picked}
      onChange={() => !locked && onChange()}
      className="relative aspect-square h-auto w-full min-w-0 overflow-hidden rounded-md bg-accent/40 p-0 data-[selected=true]:bg-accent/40"
    >
      <span
        className={`relative block size-full overflow-hidden transition-transform [&_svg]:m-0! duration-150 motion-reduce:transition-none ${picked ? "scale-85 rounded-md" : ""}`}
      >
        {children}
      </span>
      {picked && (
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="absolute top-1 left-1 size-6"
        >
          <circle cx={12} cy={12} r={11} className="fill-accent" />
          <path
            d="m7 12.5 3.5 3.5 6.5-7.5"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="fill-none stroke-accent-foreground"
          />
        </svg>
      )}
    </ToggleButton>
  );
}

type Moment = readonly [ms: number, position: number];
const gaps = [206, 168, 232, 142];
const botSlide = 700;

/** A piece cut out of a photo to slide back, and the speed it was moved at. */
export function SliderCaptcha() {
  const id = useId();
  const [round, setRound] = useState(0);
  const [position, setPosition] = useState(8);
  const [verdict, setVerdict] = useState<Verdict>("open");
  const [trail, setTrail] = useState<readonly Moment[]>([]);
  const frame = useRef(0);
  const [moving, setMoving] = useState(false);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const gap = gaps[round % gaps.length];
  const start = trail[0]?.[0] ?? 0;
  const length = Math.max(1, (trail.at(-1)?.[0] ?? 0) - start);
  const reset = () => {
    setPosition(8);
    setTrail([]);
    setVerdict("open");
  };
  const done = verdict === "passed" || verdict === "bot";
  return (
    <CaptchaBox
      title="Slide the piece into the gap"
      intro="Drag the handle until the piece fits, then let go."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={moving}
            onPress={() => {
              setRound(round + 1);
              reset();
            }}
          >
            New picture
          </Button>
          <WatchBot
            isDisabled={moving}
            onPress={() => {
              reset();
              setMoving(true);
              const began = performance.now();
              const step = (now: number) => {
                const share = Math.min(
                  1,
                  Math.max(0, (now - began) / botSlide),
                );
                setPosition(8 + share * (gap - 8));
                if (share < 1) frame.current = requestAnimationFrame(step);
                else {
                  setTrail([
                    [0, 8],
                    [botSlide, gap],
                  ]);
                  setVerdict("bot");
                  setMoving(false);
                }
              };
              frame.current = requestAnimationFrame(step);
            }}
          />
        </>
      }
      note={
        verdict === "bot"
          ? "It fits, but the line is perfectly straight. No hand moves like that, and that is what a good check looks for."
          : verdict === "passed"
            ? "It fits. Your line starts slowly, speeds up and brakes before the gap. That is what a hand looks like."
            : verdict === "failed"
              ? "Not quite there yet."
              : undefined
      }
    >
      <PuzzlePicture id={id} gap={gap} position={position} />
      <Slider
        aria-label="Position of the piece"
        value={position}
        minValue={8}
        maxValue={260}
        isDisabled={moving}
        onChange={(value) => {
          setPosition(Number(value));
          setTrail([
            ...(verdict === "open" ? trail : []),
            [performance.now(), Number(value)],
          ]);
          setVerdict("open");
        }}
        onChangeEnd={(value) =>
          setVerdict(Math.abs(Number(value) - gap) <= 4 ? "passed" : "failed")
        }
      >
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      {done && trail.length > 1 && (
        <figure className="m-0 grid gap-1.5">
          <svg
            viewBox="0 0 320 80"
            role="img"
            aria-label="Position of the piece over time"
            className="w-full rounded-xl bg-foreground/5"
          >
            <polyline
              points={trail
                .map(
                  ([ms, at]) =>
                    `${10 + (300 * (ms - start)) / length},${70 - (60 * (at - 8)) / 252}`,
                )
                .join(" ")}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={`fill-none ${verdict === "bot" ? "stroke-danger" : "stroke-accent"}`}
            />
          </svg>
          <figcaption className="flex justify-between text-xs text-muted tabular-nums">
            <span>How the piece moved</span>
            <span>{(length / 1000).toFixed(1)} seconds</span>
          </figcaption>
        </figure>
      )}
    </CaptchaBox>
  );
}

const turns = [140, 230, 75, 290];

/** A round cut-out of a photo to turn until it matches the rest. */
export function TurnCaptcha() {
  const id = useId();
  const [round, setRound] = useState(0);
  const [turned, setTurned] = useState(0);
  const [verdict, setVerdict] = useState<Verdict>("open");
  const { playing, play } = useReplay();
  const angle = turns[round % turns.length] + turned;
  const off = Math.abs(((angle + 180) % 360) - 180);
  return (
    <CaptchaBox
      title="Turn it the right way up"
      intro="Move the handle until the round part matches the picture around it."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={() => {
              setRound(round + 1);
              setTurned(0);
              setVerdict("open");
            }}
          >
            New angle
          </Button>
          <WatchBot
            isDisabled={playing}
            onPress={() => {
              const right = 360 - turns[round % turns.length];
              const steps = 40;
              setTurned(0);
              setVerdict("open");
              void play([
                ...Array.from(
                  { length: steps },
                  (_, step) =>
                    [
                      35,
                      () => setTurned(Math.round((right * (step + 1)) / steps)),
                    ] as const,
                ),
                [300, () => setVerdict("bot")],
              ]);
            }}
          />
        </>
      }
      note={
        verdict === "bot"
          ? "It has no idea what a mountain is. It turns the disc bit by bit and stops when the colours on both sides of the edge match. That is why real tests often show only the disc, without the picture around it."
          : verdict === "passed"
            ? "Straight. You didn’t calculate anything, you just saw it."
            : verdict === "failed"
              ? "Still a little crooked."
              : undefined
      }
    >
      <svg
        viewBox="0 0 320 180"
        role="img"
        aria-label="A landscape whose round middle part is turned"
        className="w-full rounded-xl"
      >
        <Landscape id={id} />
        <clipPath id={id + "disc"}>
          <circle cx={170} cy={90} r={68} />
        </clipPath>
        <g transform={`rotate(${angle} 170 90)`}>
          <g clipPath={`url(#${id}disc)`}>
            <Landscape id={id + "turned"} />
          </g>
        </g>
        <circle
          cx={170}
          cy={90}
          r={68}
          fill="none"
          stroke="#fff"
          strokeWidth={3}
        />
      </svg>
      <Slider
        aria-label="Angle"
        isDisabled={playing}
        value={turned}
        minValue={0}
        maxValue={360}
        onChange={(value) => {
          setTurned(Number(value));
          setVerdict("open");
        }}
        onChangeEnd={() => setVerdict(off <= 7 ? "passed" : "failed")}
      >
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
    </CaptchaBox>
  );
}

const spots = [
  [16, 28],
  [44, 62],
  [71, 24],
  [84, 68],
  [22, 74],
] as const;
const orders: readonly (readonly Thing[])[] = [
  ["boat", "tree", "bus", "hydrant", "light"],
  ["hydrant", "light", "boat", "tree", "bus"],
  ["bus", "hydrant", "light", "boat", "tree"],
];

/** The things to click, in order. */
export function OrderList({ wanted }: { wanted: readonly Thing[] }) {
  return (
    <ol
      aria-label="Order"
      className="mt-0! flex list-none! items-center justify-center gap-3 pl-0!"
    >
      {wanted.map((thing) => (
        <li
          key={thing}
          className="mt-0! grid size-12 place-items-center rounded-lg bg-white p-1.5"
        >
          <svg
            viewBox="0 0 100 100"
            role="img"
            aria-label={things[thing].name}
            className="size-full"
          >
            {things[thing].picture}
          </svg>
        </li>
      ))}
    </ol>
  );
}

export function OrderPicture({
  placed,
  clicked,
  turn,
  onClick,
}: {
  placed: readonly Thing[];
  clicked: readonly Thing[];
  /** Tilts the things differently each time. */
  turn: number;
  onClick?: (thing: Thing) => void;
}) {
  const id = useId();
  return (
    <div className="relative">
      <svg
        viewBox="0 0 320 180"
        aria-hidden="true"
        className="w-full rounded-xl"
      >
        <Landscape id={id} />
      </svg>
      {placed.map((thing, index) => {
        const at = clicked.indexOf(thing);
        return (
          <Button
            key={thing}
            isIconOnly
            isDisabled={!onClick}
            variant="ghost"
            aria-label={things[thing].name}
            style={{
              left: `${spots[index][0]}%`,
              top: `${spots[index][1]}%`,
              rotate: `${((index * 53 + turn * 17) % 50) - 25}deg`,
            }}
            className="absolute size-14 min-w-14 -translate-1/2 overflow-visible rounded-full bg-white/75 opacity-100 p-2 data-[hovered=true]:bg-white"
            onPress={() => at < 0 && onClick?.(thing)}
          >
            <svg viewBox="0 0 100 100" className="m-0! size-full">
              {things[thing].picture}
            </svg>
            {at >= 0 && (
              <span className="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                {at + 1}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}

/** Icons scattered over a photo, to be clicked in the order asked for. */
export function OrderCaptcha() {
  const [round, setRound] = useState(0);
  const [clicked, setClicked] = useState<readonly Thing[]>([]);
  /** How often the bot has tried; it gets every fourth one right. */
  const [tries, setTries] = useState(0);
  const [bot, setBot] = useState(false);
  const { playing, play } = useReplay();
  const placed = orders[round % orders.length];
  const wanted = [placed[3], placed[0], placed[2]];
  const full = clicked.length === wanted.length;
  const verdict: Verdict = !full
    ? "open"
    : wanted.every((thing, index) => clicked[index] === thing)
      ? bot
        ? "bot"
        : "passed"
      : "failed";
  return (
    <CaptchaBox
      title="Click them in this order"
      intro="Three of the five things are asked for. The order counts."
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={() => {
              setClicked([]);
              setBot(false);
              if (full) setRound(round + 1);
            }}
          >
            {full ? "New picture" : "Start over"}
          </Button>
          <WatchBot
            isDisabled={playing}
            onPress={() => {
              const right = tries % 4 === 3;
              const clicks = right ? wanted : [wanted[0], wanted[2], wanted[1]];
              setTries(tries + 1);
              setBot(true);
              setClicked([]);
              void play(
                clicks.map((_, index) => [
                  index ? 700 : 1500,
                  () => setClicked(clicks.slice(0, index + 1)),
                ]),
              );
            }}
          />
        </>
      }
      note={
        bot
          ? verdict === "bot"
            ? "This time it worked. For a real bot, one in four is enough: it simply asks for the next picture."
            : verdict === "failed"
              ? "It found all three and still got the order wrong. The AI model in the study failed three times out of four, and thought for half a minute each time. Let it try again."
              : "Thinking …"
          : verdict === "passed"
            ? "Right. Finding things, telling them apart and keeping an order in mind: that is three tasks in one."
            : verdict === "failed"
              ? "Wrong order, or the wrong thing."
              : undefined
      }
    >
      <OrderList wanted={wanted} />
      <OrderPicture
        placed={placed}
        clicked={clicked}
        turn={round}
        onClick={(thing) => {
          if (full || playing) return;
          setBot(false);
          setClicked(bot ? [thing] : [...clicked, thing]);
        }}
      />
    </CaptchaBox>
  );
}

const pips: Record<number, readonly (readonly [number, number])[]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [27, 27],
    [73, 27],
    [50, 50],
    [27, 73],
    [73, 73],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};
const throws = [
  [3, 5, 2, 6, 4],
  [6, 1, 5, 5, 2],
  [4, 4, 3, 1, 6],
];

const diceAt = [
  [14, 24],
  [78, 78],
  [136, 18],
  [196, 80],
  [252, 26],
] as const;

export function DiceTable({
  dice,
  turn,
  read = [],
}: {
  dice: readonly number[];
  /** What a bot takes the first dice for. */
  read?: readonly number[];
  /** Lets the dice lie differently each time. */
  turn: number;
}) {
  return (
    <svg
      viewBox="0 0 320 150"
      role="img"
      aria-label="Five dice"
      className="w-full rounded-xl"
    >
      <rect width={320} height={150} fill="#24724f" />
      {dice.map((value, index) => (
        <g
          key={index}
          transform={`translate(${diceAt[index].join(" ")}) rotate(${((index * 67 + turn * 31) % 60) - 30} 26 26) scale(0.52)`}
        >
          <rect x={4} y={8} width={100} height={100} rx={18} opacity={0.3} />
          <rect width={100} height={100} rx={18} fill="#fbf8f1" />
          {pips[value].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={9} fill="#1d2338" />
          ))}
        </g>
      ))}
      {read.map((value, index) => (
        <g
          key={index}
          transform={`translate(${diceAt[index].join(" ")})`}
          className="fill-danger"
        >
          <rect
            x={-8}
            y={-8}
            width={68}
            height={68}
            rx={6}
            strokeWidth={2.5}
            className="fill-none stroke-danger"
          />
          <rect x={-8} y={-8} width={20} height={20} rx={4} />
          <text
            x={2}
            y={7}
            fontSize={14}
            fontWeight={700}
            textAnchor="middle"
            className="fill-danger-foreground"
          >
            {value}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Dice to add up: easy for people, surprisingly hard for AI models. */
export function DiceCaptcha() {
  const [round, setRound] = useState(0);
  const [typed, setTyped] = useState("");
  const [read, setRead] = useState<readonly number[]>([]);
  const { playing, play } = useReplay();
  const dice = throws[round % throws.length];
  const answer = String(dice.reduce((sum, value) => sum + value, 0));
  const verdict: Verdict =
    typed.length < answer.length
      ? "open"
      : typed === answer
        ? "passed"
        : "failed";
  return (
    <CaptchaBox
      title="Add up the dice"
      intro="How many dots are there on all five dice together?"
      verdict={verdict}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={playing}
            onPress={() => {
              setRound(round + 1);
              setTyped("");
              setRead([]);
            }}
          >
            Roll again
          </Button>
          <WatchBot
            isDisabled={playing}
            onPress={() => {
              // One of them is misread, by a single dot.
              const wrong = (round + 1) % dice.length;
              const seen = dice.map((value, index) =>
                index !== wrong ? value : value > 3 ? value - 1 : value + 1,
              );
              setTyped("");
              setRead([]);
              void play([
                ...seen.map(
                  (_, index) =>
                    [600, () => setRead(seen.slice(0, index + 1))] as const,
                ),
                [
                  700,
                  () =>
                    setTyped(
                      String(seen.reduce((sum, value) => sum + value, 0)),
                    ),
                ],
              ]);
            }}
          />
        </>
      }
      note={
        read.length > 0
          ? verdict === "failed" &&
            "Wrong: one of the dice is misread. That is all it takes. The AI model in the study thought for a minute and a half and never got the sum right. This replay is a lot faster."
          : verdict === "passed"
            ? "Right. You just did something a leading AI model failed at every single time."
            : verdict === "failed"
              ? "Count once more. There is no hurry."
              : undefined
      }
    >
      <DiceTable dice={dice} turn={round} read={read} />
      <Input
        aria-label="Sum of the dice"
        placeholder="Type the sum"
        inputMode="numeric"
        autoComplete="off"
        maxLength={2}
        className="w-full text-center"
        value={typed}
        readOnly={playing}
        onChange={(event) => {
          setRead([]);
          setTyped(event.target.value.replace(/\D/g, ""));
        }}
      />
    </CaptchaBox>
  );
}

type Point = readonly [x: number, y: number];

/** What a check can measure, for the reader and for a bot. */
function YouAndBot({
  rows,
  bot = "Simple bot",
}: {
  rows: readonly (readonly [
    name: string,
    you: string | undefined,
    bot: string,
  ])[];
  bot?: string;
}) {
  return (
    <table className="my-0! w-full text-sm tabular-nums">
      <thead className="text-muted">
        <tr className="border-b border-separator">
          <th className="py-2 text-start font-normal">What it can see</th>
          <th className="px-3 py-2 text-end font-normal">You</th>
          <th className="py-2 text-end font-normal">{bot}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, you = "–", other]) => (
          <tr key={name} className="border-b border-separator last:border-0">
            <th className="py-2 text-start font-medium">{name}</th>
            <td className="px-3 py-2 text-end whitespace-nowrap">{you}</td>
            <td className="py-2 text-end whitespace-nowrap">{other}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What a check can tell from a single click. */
type Click = {
  /** The way taken, as a multiple of the straight line. */
  detour?: number;
  /** Pixels between the click and the middle of the box. */
  off?: number;
  /** Milliseconds the button was held. */
  press?: number;
};
const simpleBot: Click = { detour: 1, off: 0, press: 1 };
const clues: readonly [string, (click: Click) => string][] = [
  [
    "Way to the box",
    ({ detour }) =>
      detour === undefined ? "none" : `${detour.toFixed(2)}× direct`,
  ],
  [
    "Distance from the middle",
    ({ off }) => (off === undefined ? "–" : `${Math.round(off)} px`),
  ],
  [
    "Button held for",
    ({ press }) => (press === undefined ? "–" : `${Math.round(press)} ms`),
  ],
];

/** Draws the way the reader's pointer took to a checkbox. */
export function PointerPath() {
  const pad = useRef<HTMLDivElement>(null);
  const moves = useRef<Point[]>([]);
  const [path, setPath] = useState<Point[]>();
  const [ticked, setTicked] = useState<"person" | "bot">();
  /** The reader's click, kept to compare it with the bot's. */
  const [mine, setMine] = useState<Click>();
  const click = useRef<Click & { began: number }>({ began: 0 });
  const from = useRef<HTMLSpanElement>(null);
  const to = useRef<HTMLSpanElement>(null);
  /** The bot's way, as far as it has come. */
  const [bot, setBot] = useState<readonly [Point, Point]>();
  const { playing, play } = useReplay();
  const middle = (element: HTMLElement): Point => {
    const box = pad.current!.getBoundingClientRect();
    const { left, top, width, height } = element.getBoundingClientRect();
    return [
      (100 * (left + width / 2 - box.left)) / box.width,
      (100 * (top + height / 2 - box.top)) / box.height,
    ];
  };
  const watch = () => {
    const start = middle(from.current!);
    const end = middle(to.current!);
    const steps = 12;
    setPath(undefined);
    setTicked(undefined);
    setBot([start, start]);
    void play([
      ...Array.from({ length: steps }, (_, step) => {
        const share = (step + 1) / steps;
        const now: Point = [
          start[0] + share * (end[0] - start[0]),
          start[1] + share * (end[1] - start[1]),
        ];
        return [step ? 25 : 400, () => setBot([start, now])] as const;
      }),
      [50, () => setTicked("bot")],
    ]);
  };
  const record = (event: PointerEvent) => {
    if (path || bot || event.pointerType !== "mouse" || !pad.current) return;
    const box = pad.current.getBoundingClientRect();
    moves.current.push([
      Math.round(((event.clientX - box.left) / box.width) * 1000) / 10,
      Math.round(((event.clientY - box.top) / box.height) * 1000) / 10,
    ]);
  };
  const line = path && path.length > 5 ? path : undefined;
  const straight = bot ?? (line && [line[0], line.at(-1)!]);
  return (
    <CaptchaBox
      title="Tick the box"
      intro="Go from the start to the box and click it as you normally would. Then look at what you gave away."
      verdict={ticked === "bot" ? "caught" : ticked ? "passed" : "open"}
      actions={
        <>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={!ticked || playing}
            onPress={() => {
              setPath(undefined);
              setTicked(undefined);
              setBot(undefined);
              moves.current = [];
            }}
          >
            Once more
          </Button>
          <WatchBot isDisabled={playing} onPress={watch} />
        </>
      }
      note={
        ticked === "bot" ? (
          "No detour, the exact middle, a click that lasts a moment: nobody uses a mouse like that. So this bot is caught. A better one adds bends and pauses."
        ) : line ? (
          <>
            <span className="font-semibold text-accent">Your way</span> to the
            box, and the{" "}
            <span className="font-semibold text-danger">straight line</span> a
            simple program would take.
          </>
        ) : (
          path &&
          "You used a finger or the keyboard, so there is no path to look at. That is why a check can’t rely on this alone."
        )
      }
    >
      <div
        ref={pad}
        // Only the way since the pointer last came in, or left the start.
        onPointerEnter={(event) => {
          if (!path) moves.current = [];
          record(event);
        }}
        onPointerMove={record}
        onPointerDownCapture={(event) => {
          const { left, top, width, height } =
            to.current!.getBoundingClientRect();
          click.current = {
            began: event.timeStamp,
            off: Math.hypot(
              event.clientX - left - width / 2,
              event.clientY - top - height / 2,
            ),
          };
        }}
        onPointerUpCapture={(event) => {
          click.current.press = event.timeStamp - click.current.began;
        }}
        onKeyDownCapture={() => {
          click.current = { began: 0 };
        }}
        className="relative h-52 overflow-hidden rounded-xl bg-foreground/5"
      >
        <span
          ref={from}
          onPointerEnter={() => {
            if (!path) moves.current = [];
          }}
          className="absolute top-3 left-3 rounded-full border border-dashed border-foreground/30 px-3 py-1.5 text-xs font-medium text-muted"
        >
          {straight ? " " : "Start here"}
        </span>
        <Button
          variant="outline"
          className="absolute right-4 bottom-6 h-14 gap-3 rounded-lg bg-surface px-4"
          onPress={() => {
            if (ticked || playing) return;
            setBot(undefined);
            setPath([...moves.current]);
            setTicked("person");
            const box = pad.current!.getBoundingClientRect();
            const way = moves.current.map(
              ([x, y]) => [x * box.width, y * box.height] as const,
            );
            const between = (a: Point, b: Point) =>
              Math.hypot(a[0] - b[0], a[1] - b[1]);
            const { off, press } = click.current;
            setMine({
              detour:
                way.length > 5
                  ? way
                      .slice(1)
                      .reduce(
                        (sum, point, index) => sum + between(way[index], point),
                        0,
                      ) / Math.max(1, between(way[0], way.at(-1)!))
                  : undefined,
              off,
              press,
            });
          }}
        >
          <span
            ref={to}
            className={`grid size-6 place-items-center rounded border-2 ${ticked === "bot" ? "border-danger bg-danger" : ticked ? "border-success bg-success" : "border-foreground/40"}`}
          >
            {ticked && (
              <svg viewBox="0 0 24 24" className="m-0! size-5">
                <path
                  d={
                    ticked === "bot"
                      ? "m7 7 10 10m0-10-10 10"
                      : "m6 12.5 4 4 8-9"
                  }
                  strokeWidth={3}
                  className="fill-none stroke-background"
                />
              </svg>
            )}
          </span>
          I’m not a robot
        </Button>
        {straight && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 size-full"
          >
            <path
              d={`M${straight[0].join(" ")}L${straight[1].join(" ")}`}
              vectorEffect="non-scaling-stroke"
              strokeDasharray="6 6"
              strokeWidth={2}
              className="fill-none stroke-danger"
            />
            {line && (
              <polyline
                points={line.map((point) => point.join(",")).join(" ")}
                vectorEffect="non-scaling-stroke"
                strokeWidth={3}
                strokeLinejoin="round"
                className="fill-none stroke-accent"
              />
            )}
            {(ticked === "bot" ? straight.slice(0, 1) : straight).map(
              (point, index) => (
                // A line without length, so that the dot stays round.
                <path
                  key={index}
                  d={`M${point.join(" ")}h0.001`}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={11}
                  strokeLinecap="round"
                  className={bot ? "stroke-danger" : "stroke-accent"}
                />
              ),
            )}
          </svg>
        )}
      </div>
      {ticked && (
        <YouAndBot
          rows={clues.map(([name, read]) => [
            name,
            mine && read(mine),
            read(simpleBot),
          ])}
        />
      )}
    </CaptchaBox>
  );
}

const holdFor = 2000;

/** What a check can tell from somebody holding a button. */
type Hold = {
  /** Milliseconds between the full button and letting go. */
  late: number;
  /** How far the pointer was from where it started, over time. */
  wobble: readonly (readonly [time: number, pixels: number])[];
};
const farthest = ({ wobble }: Hold) =>
  Math.max(0, ...wobble.map(([, pixels]) => pixels));

/** How still somebody held the button: one line for each. */
function Wobble({ you, bot }: { you?: Hold; bot?: Hold }) {
  const top = Math.max(
    4,
    ...[you, bot].map((hold) => (hold ? farthest(hold) : 0)),
  );
  const line = ({ wobble, late }: Hold) =>
    [
      [0, 0] as const,
      ...wobble,
      [holdFor + late, wobble.at(-1)?.[1] ?? 0] as const,
    ]
      .map(
        ([time, pixels]) =>
          `${Math.min(100, (100 * time) / (holdFor + 500))},${36 - (32 * pixels) / top}`,
      )
      .join(" ");
  return (
    <div className="grid gap-1.5 text-sm">
      <p className="text-sm! text-muted">
        Movement while holding:{" "}
        {you && <span className="font-semibold text-accent">you</span>}
        {you && bot && " and "}
        {bot && <span className="font-semibold text-danger">the bot</span>}
      </p>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-14 w-full rounded-lg bg-foreground/5"
      >
        {[you, bot].map(
          (hold, index) =>
            hold && (
              <polyline
                key={index}
                points={line(hold)}
                vectorEffect="non-scaling-stroke"
                strokeWidth={2}
                strokeLinejoin="round"
                className={`fill-none ${index ? "stroke-danger" : "stroke-accent"}`}
              />
            ),
        )}
      </svg>
    </div>
  );
}

/** A button to keep pressed until it is full. */
export function HoldCaptcha() {
  const [held, setHeld] = useState(0);
  const [verdict, setVerdict] = useState<Verdict>("open");
  const [mine, setMine] = useState<Hold>();
  const [bot, setBot] = useState<Hold>();
  const { playing, play } = useReplay();
  const since = useRef(0);
  const start = useRef<Point>(undefined);
  const wobble = useRef<(readonly [number, number])[]>([]);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const share = Math.min(1, held / holdFor);
  /** After the simple bot was caught, a better one has a go. */
  const better = verdict === "caught";
  const watch = () => {
    const steps = 50;
    let away = 0;
    const next: Hold = better
      ? {
          late: 180 + Math.random() * 200,
          wobble: Array.from({ length: 40 }, (_, step) => {
            away = Math.max(
              0,
              Math.min(4, away + (Math.random() - 0.45) * 1.6),
            );
            return [((step + 1) * holdFor) / 40, away] as const;
          }),
        }
      : { late: 0, wobble: [] };
    setHeld(0);
    setBot(undefined);
    setVerdict("open");
    void play([
      ...Array.from(
        { length: steps },
        (_, step) =>
          [
            holdFor / steps,
            () => setHeld((holdFor * (step + 1)) / steps),
          ] as const,
      ),
      [
        next.late,
        () => {
          setBot(next);
          setVerdict(better ? "bot" : "caught");
        },
      ],
    ]);
  };
  const seconds = (hold: Hold) => `${(hold.late / 1000).toFixed(2)} s`;
  const pixels = (hold: Hold) => `${farthest(hold).toFixed(1)} px`;
  const result = verdict !== "open" && verdict !== "failed";
  return (
    <CaptchaBox
      title="Press and hold"
      intro="Keep the button pressed until it is full, then let go. The space bar works too."
      verdict={verdict}
      actions={
        <WatchBot isDisabled={playing} better={better} onPress={watch} />
      }
      note={
        verdict === "caught"
          ? "It holds the button without the slightest movement and lets go at the very moment it is full. No hand can do that, so it is caught. But whoever wrote it can see that too."
          : verdict === "bot"
            ? "This one adds a random delay and a random wobble, and our simple check lets it through. A stricter one could still find it: a person’s hand isn’t random. It has its own rhythm, and that is harder to copy than a few random numbers."
            : verdict === "passed"
              ? "You let go a moment after the button was full. That is your reaction time. A hand usually moves a little as well, unless it rests on a mouse. Now watch a bot."
              : verdict === "failed"
                ? "Too short. Hold it a little longer."
                : undefined
      }
    >
      <div
        onPointerDownCapture={(event) => {
          start.current = [event.clientX, event.clientY];
        }}
        onKeyDownCapture={() => {
          start.current = undefined;
        }}
        onPointerMoveCapture={(event) => {
          if (!start.current) return;
          wobble.current.push([
            performance.now() - since.current,
            Math.hypot(
              event.clientX - start.current[0],
              event.clientY - start.current[1],
            ),
          ]);
        }}
      >
        <Button
          variant="outline"
          className="relative my-4 h-16 w-full touch-none overflow-hidden rounded-full text-base font-semibold opacity-100 select-none"
          isDisabled={playing}
          onPressStart={() => {
            since.current = performance.now();
            wobble.current = [];
            setHeld(0);
            setBot(undefined);
            setVerdict("open");
            clearInterval(timer.current);
            timer.current = setInterval(
              () => setHeld(performance.now() - since.current),
              40,
            );
          }}
          onPressEnd={() => {
            clearInterval(timer.current);
            const time = performance.now() - since.current;
            start.current = undefined;
            setHeld(time >= holdFor ? time : 0);
            setVerdict(time >= holdFor ? "passed" : "failed");
            if (time >= holdFor)
              setMine({ late: time - holdFor, wobble: wobble.current });
          }}
        >
          <span
            aria-hidden="true"
            style={{ transform: `scaleX(${share})` }}
            className="absolute inset-0 origin-left bg-accent/60"
          />
          <span className="relative">
            {share === 1 && verdict === "open" ? "Let go" : "Press and hold"}
          </span>
        </Button>
      </div>
      {result && (
        <>
          <Wobble you={mine} bot={bot} />
          <YouAndBot
            bot={verdict === "bot" ? "Better bot" : "Simple bot"}
            rows={[
              ["Let go after", mine && seconds(mine), bot ? seconds(bot) : "?"],
              ["Most movement", mine && pixels(mine), bot ? pixels(bot) : "?"],
            ]}
          />
        </>
      )}
    </CaptchaBox>
  );
}

const form = [
  { field: "Name", entry: "Kim" },
  { field: "Comment", entry: "Nice article!" },
  { field: "Website", entry: "cheap-pills.example", trap: true },
];

/** A form with a field only programs can see. */
export function TrapCaptcha() {
  const [filled, setFilled] = useState<"person" | "bot">();
  const [count, setCount] = useState(0);
  const { playing, play } = useReplay();
  const [shown, setShown] = useState(false);
  const fill = (by: "person" | "bot") => {
    setFilled(by);
    setCount(0);
    setShown(false);
    play([
      ...form.map(
        (_, index) =>
          [by === "bot" ? 120 : 550, () => setCount(index + 1)] as const,
      ),
      [by === "bot" ? 500 : 100, () => setShown(by === "bot")],
    ]);
  };
  const done = filled && !playing;
  return (
    <CaptchaBox
      title="Set a trap"
      intro="No puzzle at all this time. Send the comment once as a person and once as a bot."
      verdict={!done ? "open" : filled === "bot" ? "caught" : "passed"}
      actions={
        <>
          <Button
            size="sm"
            variant="secondary"
            isDisabled={playing}
            onPress={() => fill("person")}
          >
            As a person
          </Button>
          <Button
            size="sm"
            variant="secondary"
            isDisabled={playing}
            onPress={() => fill("bot")}
          >
            As a bot
          </Button>
        </>
      }
      note={
        done &&
        (filled === "bot"
          ? "There was a third field. You couldn’t see it, but it is in the page’s code. The bot filled in everything it found, and gave itself away."
          : "Your comment is through, and you never noticed a check.")
      }
    >
      <div className="grid gap-3">
        {form.map(({ field, entry, trap }, index) =>
          trap && !shown ? null : (
            <div
              key={field}
              className={`grid gap-1 text-sm ${trap ? "rounded-lg bg-danger/10 p-2 ring-2 ring-danger" : ""}`}
            >
              <span className="font-medium">
                {field}
                {trap && (
                  <span className="font-normal text-danger">
                    {" "}
                    (hidden from people)
                  </span>
                )}
              </span>
              <span className="flex min-h-10 items-center rounded-lg border border-border bg-foreground/5 px-3">
                {index < count && (trap && filled === "person" ? "" : entry)}
              </span>
            </div>
          ),
        )}
      </div>
    </CaptchaBox>
  );
}

const habits = [
  {
    habit: "I deleted my cookies",
    why: "The check doesn’t know you from earlier visits.",
  },
  {
    habit: "I use a VPN",
    why: "You share your address with many strangers, and some of them are bots.",
  },
  {
    habit: "My browser protects me from fingerprinting",
    why: "The check sees less of your device.",
  },
] as const;

/** A simplified trust score, to show who gets the puzzles. */
export function TrustScore() {
  const [on, setOn] = useState<readonly string[]>([]);
  const score = (9 - 2 * on.length) / 10;
  return (
    <TryIt
      title="How trustworthy do you look?"
      intro="Switch on what applies to you. The points are made up, but the direction is real."
    >
      <div className="grid gap-3">
        {habits.map(({ habit, why }) => (
          <Switch
            key={habit}
            isSelected={on.includes(habit)}
            onChange={(selected: boolean) =>
              setOn(
                selected
                  ? [...on, habit]
                  : on.filter((other) => other !== habit),
              )
            }
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label>{habit}</Label>
            </Switch.Content>
            <Description>{why}</Description>
          </Switch>
        ))}
      </div>
      <Meter
        value={score * 100}
        valueLabel={score.toFixed(1)}
        color={score >= 0.5 ? "success" : "danger"}
      >
        <Label>Your score, from 0.0 (bot) to 1.0 (human)</Label>
        <Meter.Output />
        <Meter.Track>
          <Meter.Fill className="transition-[width] duration-500" />
        </Meter.Track>
      </Meter>
      <p aria-live="polite">
        {score >= 0.5
          ? "Above 0.5, you pass. You wouldn’t even notice that you were checked."
          : "Below 0.5, you get the bicycles. You have done nothing wrong, except being careful."}
      </p>
    </TryIt>
  );
}
