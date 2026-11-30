import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteProfiles } from "@datadeal/config";
import { database } from "../../../../../lib/reports";
import { currentFacts } from "../../../../../lib/insight-fact-data";

export const dynamic = "force-dynamic";

// The dark theme from packages/ui/mouve.css, as hex: the image renderer
// reads neither CSS variables nor oklch().
const color = {
  background: "#0c0d11",
  surface: "#15161a",
  foreground: "#f4f5f7",
  muted: "#8d8f95",
  accent: "#5b5ce2",
  accentText: "#8993fa",
};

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

/**
 * A fact as a 1200×630 picture for social media and downloads: the figure,
 * the statement, how many sites it rests on and when.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!database) return new Response("Unavailable", { status: 503 });
  const { facts } = await currentFacts(database);
  const fact = facts.find((item) => item.key === decodeURIComponent(key));
  if (!fact) return new Response("Not found", { status: 404 });
  const date = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: color.background,
        color: color.foreground,
        fontFamily: "Inter",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: color.accent,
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
        <div style={{ fontSize: 30, fontWeight: 700 }}>DataDeal</div>
        <div style={{ fontSize: 26, color: color.muted, marginLeft: 8 }}>
          Insights
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          style={{
            fontSize: 168,
            fontWeight: 700,
            lineHeight: 1,
            letterSpacing: -6,
            color: color.accentText,
          }}
        >
          {fact.figure}
        </div>
        <div
          style={{
            fontSize: 46,
            lineHeight: 1.25,
            maxWidth: 1000,
          }}
        >
          {fact.text}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 24,
          color: color.muted,
          borderTop: `2px solid ${color.surface}`,
          paddingTop: 24,
        }}
      >
        <div>{`Based on ${fact.sites} scanned websites · ${date}`}</div>
        <div>
          {new URL(siteProfiles.production.appOrigin).host + "/insights"}
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Inter", data: await interFont("Regular"), weight: 400 },
        { name: "Inter", data: await interFont("Bold"), weight: 700 },
      ],
      headers: {
        // The figures change with every scan; share previews may lag an hour.
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
