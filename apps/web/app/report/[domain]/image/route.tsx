import { siteCategories, siteDomain } from "@datadeal/contracts";
import { hasReportContent } from "@datadeal/scoring";
import { ratingGuidance } from "../../../../lib/rating-guidance";
import { lookup } from "../../../../lib/reports";
import {
  ShareBrand,
  shareColor,
  shareExcerpt,
  shareImage,
  shareRating,
} from "../../../../lib/share-image";
import { siteLogo } from "../../../../lib/site-logo";
import { visitorSummary } from "../../../../lib/visitor-summary";

export const dynamic = "force-dynamic";

// One line next to the logo and the score: longer names print smaller.
const maxName = 44;
const domainSize = (length: number) =>
  Math.min(72, Math.floor(1180 / Math.min(length, maxName)));

/** A report as a link preview: site, rating, verdict and what we found. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ domain: string }> },
) {
  const parsed = siteDomain.safeParse((await params).domain.toLowerCase());
  if (!parsed.success) return new Response("Not found", { status: 404 });
  const { host, report, score } = await lookup(parsed.data);
  if (!report || !score || !hasReportContent(report))
    return new Response("Not found", { status: 404 });
  const logo = await siteLogo(host);
  const tone = shareRating[score.grade] ?? shareColor.muted;
  const rated = score.score !== null;
  const verdict =
    score.practiceAssessment || score.inventoryAssessment || !rated
      ? score.verdict
      : ratingGuidance[score.grade][0];
  const excerpt = shareExcerpt(
    visitorSummary(report).claims.map(({ text }) => text),
    verdict.length > 90 ? 160 : 230,
  );
  const category =
    report.siteCategory && siteCategories[report.siteCategory.category];
  const scanned = new Date(report.completedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return shareImage(
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px 40px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 40,
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: 28, flex: 1 }}
          >
            <div
              style={{
                width: 120,
                height: 120,
                flexShrink: 0,
                borderRadius: 28,
                // White behind every logo: many are dark and see-through.
                background: logo ? "#ffffff" : shareColor.surface,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 60,
                fontWeight: 700,
                color: shareColor.muted,
              }}
            >
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt=""
                  width={84}
                  height={84}
                  style={{ objectFit: "contain" }}
                />
              ) : (
                host[0].toUpperCase()
              )}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                flex: 1,
              }}
            >
              <div
                style={{
                  fontSize: domainSize(host.length),
                  fontWeight: 700,
                  lineHeight: 1.1,
                  letterSpacing: -2,
                }}
              >
                {host.length > maxName
                  ? host.slice(0, maxName - 1) + "…"
                  : host}
              </div>
              <div style={{ fontSize: 28, color: shareColor.muted }}>
                {category ? `${category} · Privacy report` : "Privacy report"}
              </div>
            </div>
          </div>
          {rated && (
            <div
              style={{
                width: 196,
                height: 196,
                flexShrink: 0,
                borderRadius: 36,
                background: `${tone}1f`,
                color: tone,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  fontSize: 96,
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: -4,
                }}
              >
                {String(score.score)}
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, marginTop: 10 }}>
                {score.grade}
              </div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div
            style={{
              fontSize: 34,
              fontWeight: 700,
              lineHeight: 1.25,
              textWrap: "balance",
            }}
          >
            {verdict}
          </div>
          {excerpt && (
            <div
              style={{
                fontSize: 28,
                lineHeight: 1.45,
                color: shareColor.muted,
              }}
            >
              {excerpt}
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <ShareBrand label={`Scanned ${scanned}`} />
          <div
            style={{
              fontSize: 26,
              fontWeight: 700,
              color: shareColor.accentText,
            }}
          >
            See the full report →
          </div>
        </div>
      </div>
      <div style={{ display: "flex", height: 14, background: "#1e1f24" }}>
        {rated && (
          <div style={{ width: `${score.score}%`, background: tone }} />
        )}
      </div>
    </div>,
  );
}
