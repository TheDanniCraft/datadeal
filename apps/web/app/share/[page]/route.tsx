import { inventoryCosts, grades } from "@datadeal/scoring";
import { currentFacts } from "../../../lib/insight-fact-data";
import { database } from "../../../lib/reports";
import { articles } from "../../../lib/articles";
import { isSharePage, type SharePage } from "../../../lib/page-metadata";
import {
  ShareBrand,
  shareColor,
  shareImage,
  shareRating,
} from "../../../lib/share-image";

export const dynamic = "force-dynamic";

type Row = [label: string, value?: string, tone?: string];
type Card = { title: string; text: string; rows?: () => Promise<Row[]> };

/** Sites with a rating, newest scan first. */
const rated = async () =>
  (
    (await database?.recentPublishedDomains({ days: 90, limit: 200 })) ?? []
  ).filter((report) => report.score !== null);
const siteRow = (report: Awaited<ReturnType<typeof rated>>[number]): Row => [
  report.domain,
  String(report.score),
  shareRating[report.grade],
];

const cards: Record<SharePage, Card> = {
  home: {
    title: "Know the deal before you sign up.",
    text: "See what a website does with your data, in one free report.",
    rows: async () => (await rated()).slice(0, 4).map(siteRow),
  },
  reports: {
    title: "Privacy ratings, site by site",
    text: "Every report is free to open.",
    rows: async () => {
      const byScore = (await rated()).sort((a, b) => b.score! - a.score!);
      return [...byScore.slice(0, 2), ...byScore.slice(2).slice(-2)].map(
        siteRow,
      );
    },
  },
  insights: {
    title: "What websites have in common",
    text: "Trackers, countries and cookie banners across every scanned site.",
    // The same figures as the insights page.
    rows: async () => {
      if (!database) return [];
      const { facts, total } = await currentFacts(database);
      const figure = (key: string) =>
        facts.find((fact) => fact.key === key)?.figure;
      return [
        ["Sites scanned", String(total)],
        ["Track before you choose", figure("overall~tracks")],
        ["Send data outside the EU", figure("overall~outside")],
      ];
    },
  },
  methodology: {
    title: "How we rate website privacy",
    text: "The same rules for every site, and a source for every finding.",
    rows: async () =>
      grades
        .slice(0, 5)
        .map(([from, grade]) => [grade, `${from}+`, shareRating[grade]]),
  },
  learn: {
    title: "How to read a privacy report",
    text: "What the findings mean, in plain words.",
    rows: async () => [
      ["Login cookie", "no cost"],
      ["Visitor ID for analytics", `−${inventoryCosts.analyticsId}`],
      ["Advertising ID", `−${inventoryCosts.advertisingId}`],
      ["Linked ad profile", `−${inventoryCosts.linkedAdvertising}`],
    ],
  },
  articles: {
    title: "What websites do with your data",
    text: "Studies across every site we scan, and guides to protecting yourself.",
    rows: async () =>
      articles.slice(0, 4).map((article) => [article.title] as Row),
  },
  about: {
    title: "About DataDeal",
    text: "Who runs it, how it judges websites, and why a privacy site shows ads.",
    rows: async () => [
      ["Sites can pay for a rating", "never"],
      ["Score, verdict and sources", "free"],
      ["Ads with Pro", "none"],
      ["Code", "public"],
    ],
  },
  pricing: {
    title: "Free to read.\nPro to go deeper.",
    text: "The rating, the verdict and key findings cost nothing.",
    rows: async () => [
      ["Rating and verdict", "Free"],
      ["Key findings with sources", "Free"],
      ["Every advanced report", "Pro"],
      ["Ad-free", "Pro"],
    ],
  },
  developers: {
    title: "DataDeal developer API",
    text: "Privacy ratings and findings for your own tools. In preview.",
    rows: async () => [
      ["/reports/:domain", "GET"],
      ["/live/:domain", "POST"],
      ["/scans/status/:id", "GET"],
    ],
  },
  privacy: {
    title: "Privacy policy",
    text: "What data DataDeal processes, why, and which rights you have.",
  },
  terms: {
    title: "Terms",
    text: "The terms for using DataDeal, its reports and points.",
  },
  imprint: {
    title: "Imprint",
    text: "Legal provider information and contact.",
  },
  reporting: {
    title: "Spotted a wrong report?",
    text: "Tell us. A moderator checks it and the site is measured again.",
  },
  "advertising-disclosure": {
    title: "Advertising disclosure",
    text: "Where ads appear, what stays free and how to control them.",
  },
};

/** The link preview of a regular page: its topic, and a sample of it. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> },
) {
  const { page } = await params;
  if (!isSharePage(page)) return new Response("Not found", { status: 404 });
  const { title, text, rows } = cards[page];
  const panel = (await rows?.()) ?? [];
  return shareImage(
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
      }}
    >
      <ShareBrand />
      <div style={{ display: "flex", alignItems: "center", gap: 56 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 24,
            flex: 1,
          }}
        >
          <div
            style={{
              fontSize: panel.length ? 64 : 92,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: -2.5,
              whiteSpace: "pre-wrap",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.4,
              color: shareColor.muted,
            }}
          >
            {text}
          </div>
        </div>
        {panel.length > 0 && (
          <div
            style={{
              width: 460,
              display: "flex",
              flexDirection: "column",
              borderRadius: 28,
              background: shareColor.surface,
              padding: "12px 32px",
            }}
          >
            {panel.map(([label, value, tone], index) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 20,
                  padding: "18px 0",
                  fontSize: 27,
                  borderTop: index ? `1px solid ${shareColor.border}` : "none",
                }}
              >
                <div style={{ display: "flex", flex: 1 }}>{label}</div>
                {value && (
                  <div
                    style={{
                      fontWeight: 700,
                      color: tone ?? shareColor.accentText,
                    }}
                  >
                    {value}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ fontSize: 26, color: shareColor.muted }}>
        {page === "home" ? "datadeal.app" : `datadeal.app/${page}`}
      </div>
    </div>,
  );
}
