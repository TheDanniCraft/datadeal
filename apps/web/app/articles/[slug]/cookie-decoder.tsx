"use client";

import { useState } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { cookiePath, findCookie } from "../../../lib/cookies";
import { guessCookie } from "../../../lib/cookies/guess";
import { textLink } from "../../../lib/link-style";
import { Findings, TryIt } from "./try-it";

const examples = [
  "_ga",
  "_fbp=fb.1.1766948520000.1834027719",
  "__cf_bm",
  "OptanonConsent",
];

/** When Meta's pixel stored the cookie; its value carries the time. */
function firstVisit(name: string, value: string) {
  if (!/^_fb[pc]$/.test(name)) return undefined;
  const time = Number(/^fb\.\d\.(\d{13})\./.exec(value)?.[1]);
  return time
    ? new Date(time).toLocaleString("en-GB", {
        dateStyle: "long",
        timeStyle: "short",
      })
    : undefined;
}

/** Explains a cookie by its name from the cookie database, and reads the date out of Meta's. */
export function CookieDecoder() {
  const [text, setText] = useState("");
  const [name = "", value = ""] = text.trim().split(/\s*[=\s]\s*/, 2);
  const cookie = findCookie(name);
  const guess = name && !cookie ? guessCookie(name) : undefined;
  const visit = firstVisit(name, value);
  return (
    <TryIt
      title="Translate a cookie"
      intro="Type a name from your cookie list, or pick one. It stays on this page and isn’t sent anywhere."
    >
      <TextField value={text} onChange={setText} className="max-w-md">
        <Label>Cookie name</Label>
        <Input
          placeholder="_ga"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          className="font-mono"
        />
      </TextField>
      <div className="flex flex-wrap gap-2">
        {examples.map((example) => (
          <Button
            key={example}
            size="sm"
            variant="secondary"
            className="font-mono"
            onPress={() => setText(example)}
          >
            {example.split("=")[0]}
          </Button>
        ))}
      </div>
      <div aria-live="polite" className="min-h-44">
        {cookie ? (
          <>
            <Findings
              rows={[
                ["Belongs to", cookie.owner],
                ["Its job", cookie.summary],
                [
                  "Measures or tracks you",
                  cookie.purpose === "advertising" ||
                  cookie.purpose === "analytics"
                    ? "Yes"
                    : "No",
                ],
                ...(visit ? [["Stored on (your time)", visit] as const] : []),
              ]}
            />
            <p className="mt-3!">
              <a className={textLink} href={cookiePath(cookie.slug)}>
                More about {cookie.name}
              </a>
            </p>
          </>
        ) : guess ? (
          <div className="grid gap-3">
            {guess.similar && (
              <p>
                We don’t know exactly this name. Did you mean{" "}
                <a className={textLink} href={cookiePath(guess.similar.slug)}>
                  {guess.similar.name}
                </a>
                ? {guess.similar.summary}
              </p>
            )}
            {!guess.similar && guess.hints.length > 0 && (
              <>
                <p>
                  We don’t know this one, but its name gives something away:
                </p>
                <ul className="grid list-disc gap-1 ps-5">
                  {guess.hints.map((hint) => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-muted">
              {guess.similar || guess.hints.length
                ? "That is a guess from the name. The domain next to it tells you more."
                : "This name tells us nothing. Look at which domain the cookie belongs to: that often says more."}
            </p>
          </div>
        ) : (
          <p className="text-muted">Nothing entered yet.</p>
        )}
      </div>
    </TryIt>
  );
}
