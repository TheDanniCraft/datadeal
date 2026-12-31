"use client";

import { useState } from "react";
import { Button, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

/** What the picture gives away, by how the mail program loads it. */
const programs = {
  direct: {
    name: "Shows pictures",
    opened: true,
    place: "Roughly, from your IP address",
    device: true,
    note: "Your mail program fetched the picture itself. That request is all the sender needs.",
  },
  google: {
    name: "Like Gmail",
    opened: true,
    place: "Hidden",
    device: false,
    note: "Google fetched the picture for you. The sender may still learn that you opened the mail, but not where or on what.",
  },
  apple: {
    name: "Like Apple Mail",
    opened: false,
    place: "Only a rough region",
    device: false,
    note: "Apple Mail fetched the picture in the background when the mail arrived. It does so whether you read it or not, so it means nothing.",
  },
  off: {
    name: "Pictures off",
    opened: false,
    place: "Nothing",
    device: false,
    note: "No picture was fetched, so the sender doesn’t know the mail was ever read.",
  },
} as const;
type Program = keyof typeof programs;

const device = () => {
  const { userAgent } = navigator;
  const system =
    ["Android", "iPhone", "iPad", "Windows", "Mac OS", "Linux"].find((name) =>
      userAgent.includes(name),
    ) ?? "Unknown";
  return `${system.replace("Mac OS", "Mac")}, ${innerWidth < 700 ? "small" : "large"} window`;
};
const clock = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** A mail to open, next to what its sender finds out. */
export function MailPixel() {
  const [program, setProgram] = useState<Program>("direct");
  const [opened, setOpened] = useState<readonly string[]>([]);
  const [open, setOpen] = useState(false);
  const [clicked, setClicked] = useState<string>();
  const [seen, setSeen] = useState("");
  const { note, place, ...way } = programs[program];
  const reset = () => {
    setOpened([]);
    setOpen(false);
    setClicked(undefined);
  };
  const looked = opened.length > 0;
  return (
    <TryIt
      title="Open this mail"
      intro="On one side is your inbox, on the other what the shop finds out. Open the mail, then try another mail program."
    >
      <ToggleButtonGroup
        aria-label="Your mail program"
        selectionMode="single"
        disallowEmptySelection
        size="sm"
        className="flex-wrap"
        selectedKeys={[program]}
        onSelectionChange={(keys) => {
          setProgram([...keys][0] as Program);
          reset();
        }}
      >
        {Object.entries(programs).map(([id, { name }]) => (
          <ToggleButton key={id} id={id}>
            {name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid min-h-64 content-start gap-4 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">Your inbox</p>
          <div>
            <p className="text-sm! text-muted">The Sock Shop</p>
            <p className="font-semibold">We miss your feet</p>
          </div>
          {open ? (
            <>
              <p>
                It is cold outside. All wool socks are 20% off until Sunday.
                <span
                  title="The tracking pixel"
                  className={`ms-1 inline-block size-1.5 ${program === "off" ? "border border-dashed border-muted" : "bg-danger"}`}
                />
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onPress={() => {
                    setSeen(device());
                    setClicked(clock());
                  }}
                >
                  Show me the socks
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setOpen(false)}
                >
                  Close
                </Button>
              </div>
            </>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              className="justify-self-start"
              onPress={() => {
                setSeen(device());
                setOpened([...opened, clock()]);
                setOpen(true);
              }}
            >
              {looked ? "Open it again" : "Open"}
            </Button>
          )}
        </div>
        <div className="grid min-h-64 content-start gap-2 rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-sm! text-muted">What the shop knows about you</p>
          <Findings
            rows={[
              [
                "Read the mail",
                clicked
                  ? "Yes"
                  : !looked
                    ? "Not yet"
                    : way.opened
                      ? `Yes, at ${opened[0]}`
                      : "Can’t tell",
              ],
              [
                "How often",
                looked && way.device ? `${opened.length} ×` : "Can’t tell",
              ],
              [
                "Where you are",
                clicked ? programs.direct.place : looked ? place : "–",
              ],
              [
                "Device",
                clicked || (looked && way.device)
                  ? seen
                  : looked
                    ? "Hidden"
                    : "–",
              ],
              ["Clicked the link", clicked ? `Yes, at ${clicked}` : "No"],
            ]}
          />
        </div>
      </div>
      <p aria-live="polite" className="text-muted">
        {clicked
          ? "The click gave you away, in every mail program. The link has a number in it that belongs to you alone."
          : looked && note}
      </p>
    </TryIt>
  );
}
