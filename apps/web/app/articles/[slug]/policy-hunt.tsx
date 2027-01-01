"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { TryIt } from "./try-it";
import { Answer, Mark, marked } from "./answer";

/** A made-up privacy policy, sentence by sentence. Some hide something. */
const policy: readonly (readonly [text: string, catches?: string])[] = [
  ["Your privacy is very important to us."],
  [
    "We share data with our trusted partners.",
    "Which partners? The law wants the recipients, or at least what kind of companies they are. “Trusted” says nothing.",
  ],
  ["You can reach our data protection officer at privacy@shop.example."],
  [
    "We keep your data for as long as necessary.",
    "How long is that? A policy should name a period, or at least the rule that decides it, such as “until you delete your account”.",
  ],
  ["We delete server logs after 14 days."],
  [
    "We may use your data to improve our services and for other purposes.",
    "“Other purposes” can be anything. Each purpose has to be named, and so does the legal reason for it.",
  ],
  ["You can withdraw your consent at any time in the cookie settings."],
  [
    "We analyse your use of the site on the basis of our legitimate interest.",
    "This means: we didn’t ask you. It can be allowed, but you can object. Look for the sentence that says how.",
  ],
];
const total = policy.filter(([, catches]) => catches).length;

/** Lets the reader find the slippery sentences in a privacy policy. */
export function PolicyHunt() {
  const [picked, setPicked] = useState<readonly number[]>([]);
  const [last, setLast] = useState<number>();
  const found = picked.filter((index) => policy[index][1]).length;
  const over = found === total;
  return (
    <TryIt
      title="Find the four slippery sentences"
      intro="This policy is made up, but you will have met every sentence in it. Click the ones that sound good and say little."
    >
      <div className="rounded-2xl border border-border bg-background p-3 sm:p-4">
        <ul className="mt-0! grid list-none! gap-1 pl-0! [&>li]:mt-0!">
          {policy.map(([text, catches], index) => {
            const open = picked.includes(index);
            return (
              <li key={text}>
                <button
                  type="button"
                  aria-pressed={open}
                  onClick={() => {
                    setLast(index);
                    if (!open) setPicked([...picked, index]);
                  }}
                  className={`w-full cursor-pointer rounded-lg px-3 py-2 text-start transition-colors focus-visible:outline-2 focus-visible:outline-focus ${
                    open ? marked(!!catches) : "hover:bg-foreground/5"
                  }`}
                >
                  {open && (
                    <Mark
                      right={!!catches}
                      className="me-2 inline size-5 align-[-4px]"
                    />
                  )}
                  {text}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex items-center justify-between gap-4">
        <p className="font-medium tabular-nums">
          {found} of {total} found
        </p>
        {picked.length > 0 && (
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setPicked([]);
              setLast(undefined);
            }}
          >
            Start over
          </Button>
        )}
      </div>
      <div aria-live="polite" className="empty:hidden">
        {last !== undefined && (
          <Answer
            status={policy[last][1] ? "success" : "danger"}
            title={
              !policy[last][1]
                ? "No, this one is fine"
                : over && picked.length === total
                  ? "All four without a mistake"
                  : "Found one"
            }
          >
            {policy[last][1] ??
              (last === 0
                ? "Empty, but harmless. It promises nothing, so it hides nothing."
                : "It tells you something you can use.")}
          </Answer>
        )}
      </div>
    </TryIt>
  );
}
