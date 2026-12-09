import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { brand } from "@datadeal/config";

// The dark theme from packages/ui/mouve.css, as hex: the image renderer
// reads neither CSS variables nor oklch().
export const shareColor = {
  background: "#0c0d11",
  surface: "#15161a",
  border: "#2c2d33",
  foreground: "#f4f5f7",
  muted: "#8d8f95",
  accent: "#5b5ce2",
  accentText: "#8993fa",
};
export const shareRating: Record<string, string> = {
  Excellent: "#72ed7b",
  Good: "#73c3ae",
  Mixed: "#f7c15f",
  Concerning: "#ffa460",
  Poor: "#ff8f81",
  Critical: "#ff676b",
};

export const shareSize = { width: 1200, height: 630 };

const fonts = new Map<string, Promise<Buffer>>();
/**
 * Static cuts of the site's Inter (the renderer can't read the variable
 * font): Inter-Regular.ttf and Inter-Bold.ttf, made from Inter.ttf with
 * fontTools' instancer at opsz 32. The server runs in apps/web, tests from
 * the repository root.
 */
function interFont(name: "Regular" | "Bold") {
  let font = fonts.get(name);
  if (!font) {
    const path = [
      join(process.cwd(), `app/fonts/Inter-${name}.ttf`),
      join(process.cwd(), `apps/web/app/fonts/Inter-${name}.ttf`),
    ].find((candidate) => existsSync(candidate));
    if (!path) throw new Error("The image font is missing");
    font = readFile(path);
    fonts.set(name, font);
  }
  return font;
}

/** A 1200×630 PNG. The figures change with scans; previews may lag an hour. */
export async function shareImage(content: ReactNode) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: shareColor.background,
        color: shareColor.foreground,
        fontFamily: "Inter",
      }}
    >
      {content}
    </div>,
    {
      ...shareSize,
      fonts: [
        { name: "Inter", data: await interFont("Regular"), weight: 400 },
        { name: "Inter", data: await interFont("Bold"), weight: 700 },
      ],
      headers: { "Cache-Control": "public, max-age=3600" },
    },
  );
}

/** The "D" mark and the name, as in the site header. */
export function ShareBrand({ label }: { label?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 14,
          background: shareColor.accent,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 30,
          fontWeight: 700,
          color: "#ffffff",
        }}
      >
        D
      </div>
      <div style={{ fontSize: 30, fontWeight: 700 }}>{brand.name}</div>
      {label && (
        <div style={{ fontSize: 26, color: shareColor.muted, marginLeft: 8 }}>
          {label}
        </div>
      )}
    </div>
  );
}

/** Whole sentences up to `limit` characters, or the first one cut at a word. */
export function shareExcerpt(sentences: string[], limit: number) {
  let text = "";
  for (const sentence of sentences) {
    const next = text ? `${text} ${sentence}` : sentence;
    if (next.length > limit) break;
    text = next;
  }
  if (text || !sentences.length) return text;
  const cut = sentences[0].slice(0, limit - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.–-]+$/, "") + "…";
}
