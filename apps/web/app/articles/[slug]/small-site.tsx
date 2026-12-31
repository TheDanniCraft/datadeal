"use client";

import { useState } from "react";
import { Label, Slider } from "@heroui/react";
import { TryIt } from "./try-it";

const visitors = 40;

/** Shows how little a small site sees when most of its visitors refuse. */
export function SmallSite() {
  const [rejecting, setRejecting] = useState(50);
  const seen = Math.round((visitors * (100 - rejecting)) / 100);
  return (
    <TryIt
      title="You run a small website"
      intro={`It has ${visitors} visitors today. Choose how many of them click “Reject all”, and see who is left in your statistics.`}
    >
      <Slider
        value={rejecting}
        step={5}
        onChange={(value) => setRejecting(Number(value))}
      >
        <Label>Visitors who reject</Label>
        <Slider.Output>{rejecting}%</Slider.Output>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>
      <div
        aria-hidden="true"
        className="grid grid-cols-10 gap-2 sm:grid-cols-[repeat(20,minmax(0,1fr))]"
      >
        {Array.from({ length: visitors }, (_, index) => (
          <svg
            key={index}
            viewBox="0 0 20 24"
            className={`w-full max-w-6 transition-colors ${index < seen ? "fill-accent" : "fill-foreground/15"}`}
          >
            <circle cx={10} cy={6} r={5} />
            <path d="M1 24a9 10 0 0 1 18 0Z" />
          </svg>
        ))}
      </div>
      <p aria-live="polite">
        {seen === 0 ? (
          "You see nobody. As far as your statistics know, the site is empty."
        ) : (
          <>
            You see{" "}
            <strong>
              {seen} of {visitors}
            </strong>{" "}
            people. If a single one of them leaves at the sign-up form, that is{" "}
            <strong>{Math.round(100 / seen)}%</strong> of your visitors.
          </>
        )}
      </p>
    </TryIt>
  );
}
