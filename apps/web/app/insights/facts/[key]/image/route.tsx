import { siteProfiles } from "@datadeal/config";
import { database } from "../../../../../lib/reports";
import { currentFacts } from "../../../../../lib/insight-fact-data";
import {
  ShareBrand,
  shareColor as color,
  shareImage,
} from "../../../../../lib/share-image";

export const dynamic = "force-dynamic";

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

  return shareImage(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
      }}
    >
      <ShareBrand label="Insights" />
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
  );
}
