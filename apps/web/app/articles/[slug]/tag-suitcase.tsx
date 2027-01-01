"use client";

import { useState } from "react";
import { Label, Switch } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

const tags = [
  ["analytics", "Google Analytics", "Google", "which pages you read"],
  ["ads", "Google Ads", "Google", "whether an ad brought you here"],
  ["meta", "Meta Pixel", "Meta", "that you were here, for ads on Instagram"],
  ["tiktok", "TikTok Pixel", "TikTok", "that you were here, for ads on TikTok"],
  ["hotjar", "Hotjar", "Hotjar", "where you move and click"],
] as const;

/** Packs tags into the container and shows who a visitor then meets. */
export function TagSuitcase() {
  const [packed, setPacked] = useState<readonly string[]>([]);
  const inside = tags.filter(([key]) => packed.includes(key));
  const companies = new Set(["Google", ...inside.map(([, , owner]) => owner)]);
  return (
    <TryIt
      title="Pack the suitcase"
      intro="You run a shop, and the Tag Manager is already built in. Choose what goes inside."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {tags.map(([key, name]) => (
          <Switch
            key={key}
            isSelected={packed.includes(key)}
            onChange={(on) =>
              setPacked((now) =>
                on ? [...now, key] : now.filter((other) => other !== key),
              )
            }
          >
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label>{name}</Label>
            </Switch.Content>
          </Switch>
        ))}
      </div>
      <div aria-live="polite" className="grid gap-4">
        <p className="text-3xl! font-semibold tracking-tight tabular-nums">
          {companies.size} {companies.size === 1 ? "company" : "companies"}
        </p>
        <p className="text-muted">
          {inside.length === 0
            ? "An empty suitcase. Your customer’s browser only fetches the container from Google."
            : `Your customer came to buy socks. This is who else finds out. In the code of your shop, it is still one line.`}
        </p>
        {inside.length > 0 && (
          <Findings
            rows={inside.map(([, name, , learns]) => [name, learns] as const)}
          />
        )}
      </div>
    </TryIt>
  );
}
