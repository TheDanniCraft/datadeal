"use client";

import { useState } from "react";
import { Label, Meter, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { TryIt } from "./try-it";

const moments = [
  ["now", "Now"],
  ["day", "A day"],
  ["month", "A month"],
  ["year", "A year"],
] as const;

/**
 * Lets the reader move forward in time and see which cookies are left. Each
 * row holds how many of 100 cookies outlive a day, a month and a year; they
 * match the article's table.
 */
export function CookieClock({
  rows,
}: {
  rows: readonly (readonly [
    purpose: string,
    day: number,
    month: number,
    year: number,
  ])[];
}) {
  const [moment, setMoment] = useState(0);
  return (
    <TryIt
      title="You close the tab. What is left?"
      intro="Move forward in time and watch what stays. The bars count how many of 100 cookies are left if you never come back."
    >
      <ToggleButtonGroup
        aria-label="Time since your visit"
        selectionMode="single"
        disallowEmptySelection
        size="sm"

        selectedKeys={[moments[moment][0]]}
        onSelectionChange={(keys) =>
          setMoment(moments.findIndex(([key]) => keys.has(key)))
        }
      >
        {moments.map(([key, label], index) => (
          <ToggleButton key={key} id={key}>
            {index > 0 && <ToggleButtonGroup.Separator />}
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div className="grid gap-4">
        {rows.map(([purpose, ...outlive]) => {
          const left = [100, ...outlive][moment];
          return (
            <Meter key={purpose} value={left} valueLabel={`${left} of 100`}>
              <Label>{purpose}</Label>
              <Meter.Output />
              <Meter.Track>
                <Meter.Fill className="transition-[width] duration-500" />
              </Meter.Track>
            </Meter>
          );
        })}
      </div>
    </TryIt>
  );
}
