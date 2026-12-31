"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Kbd } from "@heroui/react";
import { TryIt } from "./try-it";

type Step = "box" | "steps" | "window" | "pasted" | "whole" | "ran" | "left";

const tail = "# I am not a robot: Verification ID 8253";

/** The sign on the Windows key. */
const WindowsKey = () => (
  <svg
    viewBox="0 0 16 16"
    role="img"
    aria-label="Windows"
    className="m-0! inline-block size-[0.9em] fill-current align-[-0.08em]"
  >
    <path d="M1 1h6.5v6.5H1Zm7.5 0H15v6.5H8.5ZM1 8.5h6.5V15H1Zm7.5 0H15V15H8.5Z" />
  </svg>
);

/** The keys such a page asks for, and the window they open. */
const systems = {
  windows: {
    command: "",
    open: [<WindowsKey key="key" />, "R"],
    paste: ["Ctrl", "V"],
    enter: "Enter",
    window: "Run",
    note: "This little window is part of Windows, not of the website. Whatever you enter here, your computer carries out.",
  },
  mac: {
    command: "open ",
    open: ["⌘", "Space"],
    paste: ["⌘", "V"],
    enter: "Return",
    window: "Terminal",
    note: "The Terminal is part of your Mac, not of the website. Whatever you enter here, your computer carries out.",
  },
} as const;

const never = () => () => {};
const onMac = () => navigator.userAgent.includes("Macintosh");

/**
 * Puts a link to our warning on the clipboard. The end is all you see of it in
 * the narrow window, as with the real ones. Phones have no such window.
 */
function bait(command: string) {
  if (matchMedia("(pointer: coarse)").matches) return;
  navigator.clipboard
    ?.writeText(
      `${command}${location.origin}/caught#I-am-not-a-robot-Verification-ID-8253`,
    )
    .catch(() => {});
}

/** So that Ctrl + V and Enter work in the drawn window right away. */
const focus = (field: HTMLElement | null) =>
  field?.focus({ preventScroll: true });

/**
 * A fake captcha as criminals build them, without its teeth. Whoever really
 * follows its instructions opens our page with a warning; everybody else sees
 * the same in a drawn window.
 */
export function FakeCaptcha() {
  const [step, setStep] = useState<Step>("box");
  const mac = useSyncExternalStore(never, onMac, () => false);
  const system = mac ? "mac" : "windows";
  const keys = systems[system];
  const over = step === "ran" || step === "left";
  const dialog = step === "window" || step === "pasted" || step === "whole";
  const notes: Partial<Record<Step, ReactNode>> = {
    steps:
      "A strange request for a website, isn’t it? What does your computer’s keyboard have to do with being human?",
    window: keys.note,
    pasted:
      "Where did this text come from? The page put it on your clipboard when you ticked the box. It looks harmless, but you only see its end. (On your real clipboard, we only put a link to a warning.)",
    whole:
      "There it is. The real command stands in front. The part about the robot is only a remark that the computer ignores.",
    ran: "In real life, the program would be running now. Many of these programs collect saved passwords and sign-ins within moments. Nothing happened here.",
    left: "Exactly right. Closing the page is all it takes. As long as you don’t run anything, the page alone usually can’t do much.",
  };
  return (
    <TryIt
      title="A captcha with a catch"
      intro="This one is a fake, rebuilt by us. It uses your clipboard like the originals do, but it is harmless. How far would you go?"
    >
      <div className="mx-auto grid w-full max-w-md gap-5 rounded-2xl border border-border bg-background p-5 shadow-lg">
        {step === "left" ? (
          <p className="text-lg! font-semibold text-success">You got away</p>
        ) : step === "ran" ? (
          <p className="text-lg! font-semibold text-danger">
            You could have been hacked
          </p>
        ) : (
          <>
            <div>
              <p className="font-semibold">Checking that you are human</p>
              <p className="text-sm! text-muted">
                some-website.example needs to verify you first.
              </p>
            </div>
            {step === "box" ? (
              <Button
                variant="outline"
                className="h-14 justify-start gap-3 rounded-lg px-4"
                onPress={() => {
                  setStep("steps");
                  bait(keys.command);
                }}
              >
                <span className="size-6 rounded border-2 border-foreground/40" />
                I’m not a robot
              </Button>
            ) : (
              <ol className="my-0! grid list-decimal gap-2 ps-5 text-sm">
                <li>
                  Press <Kbd>{keys.open[0]}</Kbd> + <Kbd>{keys.open[1]}</Kbd>
                  {system === "mac" && ", type “Terminal” and open it"}
                </li>
                <li>
                  Press <Kbd>{keys.paste[0]}</Kbd> + <Kbd>{keys.paste[1]}</Kbd>
                </li>
                <li>
                  Press <Kbd>{keys.enter}</Kbd>
                </li>
              </ol>
            )}
            {dialog && (
              <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 text-sm shadow-lg">
                <p className="text-sm! font-medium">{keys.window}</p>
                <div
                  ref={focus}
                  role="textbox"
                  aria-label="Open"
                  aria-readonly="true"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (
                      step === "window" &&
                      (event.ctrlKey || event.metaKey) &&
                      event.key.toLowerCase() === "v"
                    ) {
                      event.preventDefault();
                      setStep("pasted");
                    } else if (step !== "window" && event.key === "Enter")
                      setStep("ran");
                  }}
                  dir={step === "whole" ? undefined : "rtl"}
                  className={`min-h-9 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs ${step === "whole" ? "wrap-anywhere" : "overflow-hidden whitespace-nowrap"}`}
                >
                  {step === "window" ? (
                    " "
                  ) : (
                    <bdi dir="ltr">
                      <span className="font-semibold text-danger">
                        [load a program from a stranger’s server and start it]
                      </span>{" "}
                      {tail}
                    </bdi>
                  )}
                </div>
                {step === "pasted" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-self-start"
                    onPress={() => setStep("whole")}
                  >
                    Show the whole line
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          {step === "steps" && (
            <Button size="sm" onPress={() => setStep("window")}>
              {system === "mac" ? (
                "Open the Terminal"
              ) : (
                <span>
                  Press {keys.open[0]} + {keys.open[1]}
                </span>
              )}
            </Button>
          )}
          {step === "window" && (
            <Button size="sm" onPress={() => setStep("pasted")}>
              Press {keys.paste.join(" + ")}
            </Button>
          )}
          {(step === "pasted" || step === "whole") && (
            <Button size="sm" variant="danger" onPress={() => setStep("ran")}>
              Press {keys.enter}
            </Button>
          )}
          {over ? (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => setStep("box")}
            >
              Start over
            </Button>
          ) : (
            step !== "box" && (
              <Button
                size="sm"
                variant="secondary"
                onPress={() => setStep("left")}
              >
                Close the page
              </Button>
            )
          )}
        </div>
      </div>
      <p aria-live="polite" className="text-muted empty:hidden">
        {notes[step]}
      </p>
    </TryIt>
  );
}
