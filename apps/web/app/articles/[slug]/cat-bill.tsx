"use client";

import { useState } from "react";
import { Label, Slider, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

const files = {
  photo: { label: "Cat picture", megabytes: 3 },
  video: { label: "Cat video", megabytes: 100 },
} as const;
type File = keyof typeof files;

const views = [100, 10_000, 1_000_000, 10_000_000, 100_000_000] as const;
const audience = [
  "Your family has seen it.",
  "The whole village is talking about the cat.",
  "The cat is famous.",
  "The cat has an agent.",
  "The cat no longer replies to your messages.",
] as const;

// Hetzner's object storage: one terabyte of traffic included, then per terabyte.
const basePrice = 6.49;
const pricePerTerabyte = 1;

const euros = (value: number) =>
  value.toLocaleString("en-GB", { style: "currency", currency: "EUR" });

/** What it costs to store and deliver a cat, by how many people look at it. */
export function CatBill() {
  const [file, setFile] = useState<File>("photo");
  const [step, setStep] = useState(2);
  const count = views[step]!;
  const terabytes = (count * files[file].megabytes) / 1_000_000;
  const bill = basePrice + Math.max(0, terabytes - 1) * pricePerTerabyte;
  const cents = (bill / count) * 100;
  return (
    <TryIt
      title="Your cat goes viral"
      intro="You put it online, for free, out of love. This is what it costs you in a month."
    >
      <ToggleButtonGroup
        aria-label="What you put online"
        className="flex-wrap justify-start"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[file]}
        onSelectionChange={(keys) => setFile([...keys][0] as File)}
      >
        {Object.entries(files).map(([id, { label }]) => (
          <ToggleButton key={id} id={id}>
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Slider
        value={step}
        onChange={(value) => setStep(Number(value))}
        minValue={0}
        maxValue={views.length - 1}
        step={1}
      >
        <Label>Views</Label>
        <Slider.Output>{count.toLocaleString("en-GB")}</Slider.Output>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      <div aria-live="polite" className="grid gap-3">
        <p className="text-4xl! font-semibold tracking-tight tabular-nums">
          {euros(bill)}
        </p>
        <p>{audience[step]}</p>
        <Findings
          rows={[
            [
              "Data sent",
              terabytes < 1
                ? `${(terabytes * 1000).toLocaleString("en-GB")} GB`
                : `${terabytes.toLocaleString("en-GB")} TB`,
            ],
            [
              "Cost per view",
              `${cents.toLocaleString("en-GB", { maximumSignificantDigits: 2 })} cents`,
            ],
            ["Your working hours", "Not included"],
          ]}
        />
      </div>
    </TryIt>
  );
}
