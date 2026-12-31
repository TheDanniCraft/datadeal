"use client";

import { useState } from "react";
import { Button, Input, Label, TextField } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

type Cookie = {
  /** The start of the name, or all of it. */
  match: RegExp;
  owner: string;
  job: string;
  tracks: boolean;
};

const cookies: readonly Cookie[] = [
  {
    match: /^_ga$/,
    owner: "Google Analytics",
    job: "Tells you apart from other visitors",
    tracks: true,
  },
  {
    match: /^_ga_/,
    owner: "Google Analytics",
    job: "Keeps track of your current visit",
    tracks: true,
  },
  {
    match: /^_gcl_/,
    owner: "Google Ads",
    job: "Remembers that you came from an ad",
    tracks: true,
  },
  {
    match: /^_fbp$/,
    owner: "Meta (Facebook, Instagram)",
    job: "Recognises your browser for ads",
    tracks: true,
  },
  {
    match: /^_fbc$/,
    owner: "Meta (Facebook, Instagram)",
    job: "Remembers which Meta ad you clicked",
    tracks: true,
  },
  {
    match: /^IDE$/,
    owner: "Google (doubleclick.net)",
    job: "Recognises you on other sites with Google ads",
    tracks: true,
  },
  {
    match: /^__?gads$/,
    owner: "Google",
    job: "Lets a site show Google ads",
    tracks: true,
  },
  {
    match: /^(_ttp|ttcsid)/,
    owner: "TikTok",
    job: "Measures ads and fits them to you",
    tracks: true,
  },
  {
    match: /^MUID$/,
    owner: "Microsoft",
    job: "Recognises your browser across Microsoft’s sites",
    tracks: true,
  },
  {
    match: /^_uet[sv]id$/,
    owner: "Microsoft Advertising",
    job: "Measures ads",
    tracks: true,
  },
  {
    match: /^_cl(ck|sk)$/,
    owner: "Microsoft Clarity",
    job: "Connects your page views into a recording",
    tracks: true,
  },
  {
    match: /^_pk_id/,
    owner: "Matomo, usually run by the site itself",
    job: "Recognises returning visitors",
    tracks: true,
  },
  {
    match: /^__cf_bm$/,
    owner: "Cloudflare",
    job: "Tells people from bots, for half an hour",
    tracks: false,
  },
  {
    match: /^cf_clearance$/,
    owner: "Cloudflare",
    job: "Proves that you passed a check",
    tracks: false,
  },
  {
    match: /^_GRECAPTCHA$/i,
    owner: "Google reCAPTCHA",
    job: "Helps judge whether you are a bot",
    tracks: false,
  },
  {
    match: /^Optanon/,
    owner: "OneTrust, the cookie banner",
    job: "Remembers the banner and your answer",
    tracks: false,
  },
  {
    match: /^(PHPSESSID|JSESSIONID)$/i,
    owner: "The site itself",
    job: "Keeps your visit together, such as a login or a cart",
    tracks: false,
  },
];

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

/** Explains a cookie by its name, and reads the date out of Meta's. */
export function CookieDecoder() {
  const [text, setText] = useState("");
  const [name = "", value = ""] = text.trim().split(/\s*[=\s]\s*/, 2);
  const cookie = cookies.find(({ match }) => match.test(name));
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
          <Findings
            rows={[
              ["Belongs to", cookie.owner],
              ["Its job", cookie.job],
              ["Measures or tracks you", cookie.tracks ? "Yes" : "No"],
              ...(visit ? [["Stored on (your time)", visit] as const] : []),
            ]}
          />
        ) : (
          <p className="text-muted">
            {name
              ? "Not in this small dictionary. Search for the name in quotation marks, and look at which domain set it."
              : "Nothing entered yet."}
          </p>
        )}
      </div>
    </TryIt>
  );
}
