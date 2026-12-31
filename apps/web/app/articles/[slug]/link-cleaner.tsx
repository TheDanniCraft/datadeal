"use client";

import { useState } from "react";
import { Button, Input, Label, Switch, TextField } from "@heroui/react";
import { cleanLink, type PartKind } from "../../../lib/link-cleaner";
import { TryIt } from "./try-it";

const examples = [
  [
    "Instagram",
    "https://www.instagram.com/reel/C4x9example/?igsh=MWx5ZXhhbXBsZQ==",
  ],
  ["YouTube", "https://youtu.be/dQw4w9WgXcQ?si=Zk3Example7Qr&t=43"],
  [
    "Shop",
    "https://shop.example/boots?size=42&utm_source=instagram&utm_campaign=winter&fbclid=IwAR2example",
  ],
  [
    "Affiliate",
    "https://www.amazon.com/dp/B0EXAMPLE1?tag=yourfriend-20&gclid=EAIaIexample",
  ],
] as const;

const tones: Record<PartKind, string> = {
  sharer: "text-danger",
  click: "text-danger",
  campaign: "text-warning",
  partner: "text-success",
  needed: "text-muted",
};

/** Takes a pasted link apart and gives back a clean one. */
export function LinkCleaner() {
  const [text, setText] = useState<string>(examples[0][1]);
  const [keepPartner, setKeepPartner] = useState(true);
  const [copied, setCopied] = useState(false);
  const link = text.trim() ? cleanLink(text, keepPartner) : undefined;
  const change = (value: string) => {
    setText(value);
    setCopied(false);
  };
  return (
    <TryIt
      title="Wash your link"
      intro="Paste a link or pick one. It stays on this page and isn’t sent anywhere."
    >
      <TextField value={text} onChange={change}>
        <Label>Link</Label>
        <Input
          type="url"
          inputMode="url"
          placeholder="https://"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck="false"
          className="font-mono"
        />
      </TextField>
      <div className="flex flex-wrap gap-2">
        {examples.map(([name, example]) => (
          <Button
            key={name}
            size="sm"
            variant="secondary"
            onPress={() => change(example)}
          >
            {name}
          </Button>
        ))}
      </div>
      <Switch
        isSelected={keepPartner}
        onChange={(value) => {
          setKeepPartner(value);
          setCopied(false);
        }}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          Leave the commission in
        </Switch.Content>
      </Switch>
      <div aria-live="polite" className="grid min-h-60 content-start gap-5">
        {link ? (
          <>
            {link.parts.length > 0 && (
              <dl className="divide-y divide-separator text-sm">
                {link.parts.map(({ name, kind, means }) => (
                  <div key={name} className="flex justify-between gap-6 py-2.5">
                    <dt className="font-mono wrap-anywhere">{name}</dt>
                    <dd className={"text-end font-medium " + tones[kind]}>
                      {means}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {link.short ? (
              <p>
                This is a short link. The code is the link itself, so there is
                nothing to cut off. Open it in a browser and copy the long
                address from there.
              </p>
            ) : (
              <>
                <p className="rounded-xl bg-background p-4 font-mono text-sm! wrap-anywhere">
                  {link.clean}
                </p>
                <div>
                  <Button
                    onPress={() =>
                      navigator.clipboard.writeText(link.clean).then(
                        () => setCopied(true),
                        () => setCopied(false),
                      )
                    }
                  >
                    {copied ? "Copied" : "Copy the clean link"}
                  </Button>
                </div>
              </>
            )}
          </>
        ) : (
          <p className="text-muted">
            {text.trim()
              ? "That doesn’t look like a link."
              : "Nothing entered yet."}
          </p>
        )}
      </div>
    </TryIt>
  );
}
