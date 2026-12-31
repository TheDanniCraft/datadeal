"use client";

import { useState } from "react";
import { Switch } from "@heroui/react";
import { TryIt } from "./try-it";

const total = 18;
const adsOrStatistics = 13;

/** The typical site's outside addresses, with and without those for ads. */
export function OutsideAddresses() {
  const [blocked, setBlocked] = useState(false);
  return (
    <TryIt
      title="A typical website after “Accept all”"
      intro="Each square is another company’s address that your browser contacts."
    >
      <Switch isSelected={blocked} onChange={setBlocked}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          Take away ads and statistics
        </Switch.Content>
      </Switch>
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 sm:grid-cols-9">
        {Array.from({ length: total }, (_, index) => {
          const tracks = index < adsOrStatistics;
          return (
            <div
              key={index}
              className={
                "h-10 rounded-lg transition-all duration-500 motion-reduce:transition-none " +
                (tracks
                  ? blocked
                    ? "scale-75 bg-danger opacity-10"
                    : "bg-danger"
                  : "bg-success")
              }
            />
          );
        })}
      </div>
      <p aria-live="polite">
        {blocked
          ? `${total - adsOrStatistics} left, for things like pictures, fonts, videos or the cookie banner.`
          : `${total} addresses. The ${adsOrStatistics} red ones are there for ads or statistics.`}
      </p>
    </TryIt>
  );
}
