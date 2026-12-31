"use client";

import { useState } from "react";
import { Button } from "@heroui/react";
import { Findings, TryIt } from "./try-it";

/** Draws text and shapes and shortens the pixels to a code, like a canvas script. */
async function drawingCode() {
  const canvas = document.createElement("canvas");
  canvas.width = 240;
  canvas.height = 60;
  const context = canvas.getContext("2d");
  if (!context) return "Blocked";
  context.fillStyle = "#f60";
  context.fillRect(100, 5, 80, 40);
  context.fillStyle = "#069";
  context.font = "18px Arial";
  context.fillText("DataDeal, 1234 😀", 4, 32);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canvas.toDataURL()),
  );
  return [...new Uint8Array(hash).slice(0, 4)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function graphicsCard() {
  const context = document.createElement("canvas").getContext("webgl");
  const info = context?.getExtension("WEBGL_debug_renderer_info");
  return context && info
    ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL))
    : "Not revealed";
}

/** Asks this browser what fingerprinting scripts ask; only after a click. */
export function BrowserAnswers() {
  const [rows, setRows] = useState<[string, string][]>();
  async function ask() {
    setRows([
      [
        "Screen",
        `${screen.width} × ${screen.height}, zoom factor ${devicePixelRatio.toFixed(2)}`,
      ],
      ["Languages", navigator.languages.join(", ")],
      ["Time zone", Intl.DateTimeFormat().resolvedOptions().timeZone],
      ["Processor cores", String(navigator.hardwareConcurrency)],
      [
        "Dark mode",
        matchMedia("(prefers-color-scheme: dark)").matches ? "On" : "Off",
      ],
      ["Graphics card", graphicsCard()],
      ["Code of a hidden drawing", await drawingCode()],
    ]);
  }
  return (
    <TryIt
      title="What does your browser answer?"
      intro="Ask it a few of the questions a fingerprinting script asks. The answers stay on this page and are not sent or stored."
    >
      <Button variant="secondary" className="justify-self-start" onPress={ask}>
        {rows ? "Ask again" : "Ask my browser"}
      </Button>
      <div aria-live="polite">
        {rows && (
          <div className="grid gap-4">
            <Findings rows={rows} />
            <p className="text-sm text-muted">
              Ask again, or come back tomorrow: the answers will hardly change.
              That is the whole trick. Some browsers give vague or random
              answers on purpose, for example in the graphics card and the
              drawing.
            </p>
          </div>
        )}
      </div>
    </TryIt>
  );
}
