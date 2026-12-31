import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  Document,
  Font,
  Link,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { ReportPdfData } from "./report-pdf";

// The site's own Inter, so names and excerpts in any Latin, Greek or
// Cyrillic script print correctly. Registered once per server process.
let fontReady = false;
function registerFont() {
  if (fontReady) return;
  // The server runs in apps/web; tests run from the repository root.
  const path = [
    join(process.cwd(), "app/fonts/Inter.ttf"),
    join(process.cwd(), "apps/web/app/fonts/Inter.ttf"),
  ].find((candidate) => existsSync(candidate));
  if (!path) throw new Error("The report font is missing");
  const font = "data:font/ttf;base64," + readFileSync(path).toString("base64");
  Font.register({ family: "Inter", src: font });
  // Long URLs and script paths wrap anywhere instead of overflowing.
  Font.registerHyphenationCallback((word) =>
    word.length > 24 ? word.match(/.{1,12}/g)! : [word],
  );
  fontReady = true;
}

const color = {
  text: "#1f2328",
  muted: "#59636e",
  border: "#d1d9e0",
  surface: "#f6f8fa",
  accent: "#0969da",
  success: "#1a7f37",
  warning: "#9a6700",
  danger: "#cf222e",
};

const gradeColor: Record<string, string> = {
  Excellent: color.success,
  Good: color.success,
  Mixed: color.warning,
  Concerning: color.danger,
  Poor: color.danger,
  Critical: color.danger,
  Unrated: color.muted,
};

const styles = StyleSheet.create({
  page: {
    fontFamily: "Inter",
    fontSize: 9.5,
    lineHeight: 1.45,
    color: color.text,
    paddingTop: 44,
    paddingBottom: 56,
    paddingHorizontal: 48,
  },
  brand: { fontSize: 8, color: color.muted, letterSpacing: 1 },
  domain: { fontSize: 24, lineHeight: 1.25, marginTop: 4 },
  meta: { fontSize: 8.5, color: color.muted, marginTop: 2 },
  scoreRow: {
    flexDirection: "row",
    marginTop: 18,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 6,
  },
  scoreBox: {
    width: 110,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRightWidth: 1,
    borderRightColor: color.border,
  },
  scoreNumber: { fontSize: 32, lineHeight: 1.1 },
  scoreOf: { fontSize: 8, color: color.muted },
  grade: { fontSize: 11, marginTop: 4 },
  verdictBox: { flex: 1, padding: 14, justifyContent: "center" },
  section: { marginTop: 20 },
  h2: {
    fontSize: 13,
    lineHeight: 1.3,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  h3: { fontSize: 10.5, lineHeight: 1.3, marginTop: 8, marginBottom: 4 },
  muted: { color: color.muted },
  small: { fontSize: 8, color: color.muted },
  row: {
    flexDirection: "row",
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  total: {
    flexDirection: "row",
    paddingVertical: 6,
    backgroundColor: color.surface,
  },
  grow: { flex: 1, paddingRight: 10 },
  number: { width: 44, textAlign: "right" },
  bullet: { flexDirection: "row", marginBottom: 4 },
  dot: { width: 10, color: color.muted },
  card: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 5,
    padding: 9,
    marginBottom: 6,
  },
  tag: { fontSize: 7.5, marginRight: 8 },
  th: { fontSize: 8, color: color.muted },
  footer: {
    position: "absolute",
    bottom: 26,
    left: 48,
    right: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: color.muted,
  },
});

const purposeLabels = {
  advertising: "Advertising",
  analytics: "Analytics",
  hosting: "Hosting",
  needed: "Needed for the site",
  unknown: "Unidentified",
} as const;
const purposeColor = {
  advertising: color.danger,
  analytics: color.warning,
  hosting: color.muted,
  needed: color.success,
  unknown: color.muted,
} as const;
const timingLabels = {
  after_reject: "Even after you reject",
  before_choice: "Before you choose",
  after_accept: "After you accept",
  on_use: "When you use a feature",
} as const;
const expiryLabels = {
  within_day: "up to a day",
  within_month: "up to a month",
  within_year: "up to a year",
  over_year: "over a year",
} as const;
const fieldLabels = {
  email: "email address",
  advertising_id: "advertising ID",
  identifier: "ID",
  page_url: "pages visited",
  event_name: "actions on the page",
} as const;
const severityLabel = {
  positive: ["Good", color.success],
  informational: ["Info", color.muted],
  caution: ["Caution", color.warning],
  critical: ["Critical", color.danger],
} as const;
const checkLabel = {
  pass: ["Pass", color.success],
  fail: ["Fail", color.danger],
  unmeasured: ["Not measured", color.muted],
} as const;

function formatDate(iso: string) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(iso)) + " UTC"
  );
}

function Section({
  title,
  children,
  breakBefore,
}: {
  title: string;
  children: ReactNode;
  breakBefore?: boolean;
}) {
  return (
    <View style={styles.section} break={breakBefore}>
      {/* The heading never ends a page on its own. */}
      <Text style={styles.h2} minPresenceAhead={80}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={styles.bullet} wrap={false}>
      <Text style={styles.dot}>•</Text>
      <Text style={styles.grow}>{children}</Text>
    </View>
  );
}

function Tag({ text, tone }: { text: string; tone: string }) {
  return (
    <Text style={[styles.tag, { color: tone }]}>{text.toUpperCase()}</Text>
  );
}

function ScoreBreakdown({ score }: { score: ReportPdfData["score"] }) {
  return (
    <Section title="How the score is calculated">
      <Text style={styles.muted}>{score.basis}.</Text>
      {score.steps.length > 0 && (
        <View style={{ marginTop: 8 }}>
          {score.steps.map((step) => (
            <View key={step.label} style={styles.row} wrap={false}>
              <View style={styles.grow}>
                <Text>{step.label}</Text>
                {step.hint && <Text style={styles.small}>{step.hint}</Text>}
              </View>
              <Text style={styles.number}>{step.value}</Text>
            </View>
          ))}
          <View style={styles.total}>
            <Text style={styles.grow}>Score</Text>
            <Text style={styles.number}>{score.score ?? "Unrated"}</Text>
          </View>
        </View>
      )}
      {score.costs.length > 0 && (
        <>
          <Text style={styles.h3} minPresenceAhead={60}>
            Biggest costs
          </Text>
          <Text
            style={[styles.small, { marginBottom: 4 }]}
            minPresenceAhead={40}
          >
            Each cost as if it were the only one. The largest counts in full;
            all others together count less, at most 30 points.
          </Text>
          {score.costs.map((row, index) => (
            <View key={index} style={styles.row} wrap={false}>
              <View style={styles.grow}>
                <Text>
                  {row.name}
                  {row.beforeChoice && (
                    <Text style={styles.muted}> · before you choose</Text>
                  )}
                  {row.outsideEu && (
                    <Text style={styles.muted}> · outside the EU</Text>
                  )}
                </Text>
                <Text style={styles.small}>{row.reason}</Text>
              </View>
              <Text style={styles.number}>−{row.cost}</Text>
            </View>
          ))}
        </>
      )}
      {score.adjustments.length > 0 && (
        <>
          <Text style={styles.h3} minPresenceAhead={60}>
            Adjustments
          </Text>
          {score.adjustments.map((row, index) => (
            <View key={index} style={styles.row} wrap={false}>
              <Text style={styles.grow}>{row.title}</Text>
              <Text style={styles.number}>
                {(row.adjustment > 0 ? "+" : "−") + Math.abs(row.adjustment)}
              </Text>
            </View>
          ))}
        </>
      )}
      <Text style={[styles.small, { marginTop: 8 }]}>
        {score.coverage ? score.coverage + " " : ""}
        {score.confidence} confidence.
      </Text>
    </Section>
  );
}

function ScanSummary({ data }: { data: ReportPdfData }) {
  if (!data.summary.length && !data.visits.length) return null;
  return (
    <Section title="Scan summary">
      {data.summary.map((text, index) => (
        <Bullet key={index}>{text}</Bullet>
      ))}
      {data.visits.length > 0 && (
        <View style={{ marginTop: 8 }}>
          <View style={styles.row}>
            <Text style={[styles.th, styles.grow]}>Homepage visit</Text>
            <Text style={[styles.th, styles.number, { width: 64 }]}>
              Requests
            </Text>
            <Text style={[styles.th, styles.number, { width: 64 }]}>
              Cookies
            </Text>
            <Text style={[styles.th, styles.number, { width: 64 }]}>
              Storage
            </Text>
            <Text style={[styles.th, styles.number, { width: 84 }]}>
              Outside domains
            </Text>
          </View>
          {data.visits.map((visit) => (
            <View key={visit.scenario} style={styles.row} wrap={false}>
              <Text style={styles.grow}>{visit.scenario}</Text>
              <Text style={[styles.number, { width: 64 }]}>
                {visit.requests}
              </Text>
              <Text style={[styles.number, { width: 64 }]}>
                {visit.cookies}
              </Text>
              <Text style={[styles.number, { width: 64 }]}>
                {visit.storage}
              </Text>
              <Text style={[styles.number, { width: 84 }]}>
                {visit.outside}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}

function Companies({ data }: { data: ReportPdfData }) {
  if (data.companies.length)
    return (
      <Section title={`Companies (${data.companies.length})`}>
        {data.companies.map((company) => {
          const stored = company.cookies + company.otherStorage;
          const facts = [
            timingLabels[company.timing],
            stored &&
              `${stored} stored ${stored === 1 ? "item" : "items"}` +
                (company.longestExpiry
                  ? `, kept ${expiryLabels[company.longestExpiry]}`
                  : ""),
            company.received.length &&
              "Receives: " +
                company.received.map((field) => fieldLabels[field]).join(", "),
            company.outsideEu && "Based outside the EU",
          ].filter(Boolean);
          return (
            <View key={company.key} style={styles.card} wrap={false}>
              <View style={{ flexDirection: "row" }}>
                <View style={styles.grow}>
                  <Text style={{ fontSize: 10.5 }}>
                    {company.name}
                    {company.firstParty && (
                      <Text style={styles.muted}> · this site</Text>
                    )}
                  </Text>
                  <Tag
                    text={purposeLabels[company.purpose]}
                    tone={purposeColor[company.purpose]}
                  />
                </View>
                {company.cost > 0 && (
                  <Text style={styles.number}>−{Math.round(company.cost)}</Text>
                )}
              </View>
              <Text style={{ marginTop: 3 }}>{company.reason}</Text>
              {facts.length > 0 && (
                <Text style={[styles.small, { marginTop: 3 }]}>
                  {facts.join(" · ")}
                </Text>
              )}
              {company.domains.length > 0 && (
                <Text style={styles.small}>{company.domains.join(", ")}</Text>
              )}
            </View>
          );
        })}
      </Section>
    );
  if (!data.practices.length) return null;
  return (
    <Section title="What the site does with your data">
      {data.practices.map((row, index) => (
        <Bullet key={index}>
          {row.summary}
          {row.significance ? (
            <Text style={styles.muted}> {row.significance}</Text>
          ) : null}
        </Bullet>
      ))}
    </Section>
  );
}

function Findings({ data }: { data: ReportPdfData }) {
  if (!data.findings.length) return null;
  return (
    <Section title="Findings">
      {data.findings.map((row, index) => {
        const [label, tone] = severityLabel[row.severity];
        return (
          <View key={index} style={styles.card} wrap={false}>
            <View style={{ flexDirection: "row" }}>
              <Tag text={label} tone={tone} />
              <Text style={[styles.tag, { color: color.muted }]}>
                {row.confidence.toUpperCase()} CONFIDENCE
              </Text>
            </View>
            <Text style={{ fontSize: 10.5, marginTop: 2 }}>{row.title}</Text>
            <Text style={{ marginTop: 2 }}>{row.explanation}</Text>
          </View>
        );
      })}
    </Section>
  );
}

function Banner({ data }: { data: ReportPdfData }) {
  return (
    <Section title="Cookie banner checklist">
      {!data.banner ? (
        <Text style={styles.muted}>
          No cookie banner was found in this scan.
        </Text>
      ) : (
        <>
          {data.banner.heading && (
            <Text style={[styles.muted, { marginBottom: 4 }]}>
              Banner titled “{data.banner.heading}”.
            </Text>
          )}
          {data.banner.checks.map((check, index) => {
            const [label, tone] = checkLabel[check.status];
            return (
              <View key={index} style={styles.row} wrap={false}>
                <Text style={[styles.tag, { color: tone, width: 64 }]}>
                  {label.toUpperCase()}
                </Text>
                <View style={styles.grow}>
                  <Text>{check.text}</Text>
                  {check.items.map((item) => (
                    <Text key={item.name} style={styles.small}>
                      {item.name}: {item.detail}
                    </Text>
                  ))}
                </View>
                <Text style={styles.number}>
                  {check.points
                    ? (check.points > 0 ? "+" : "−") + Math.abs(check.points)
                    : ""}
                </Text>
              </View>
            );
          })}
        </>
      )}
    </Section>
  );
}

function Fingerprinting({ data }: { data: ReportPdfData }) {
  const { fingerprinting } = data;
  const column = { width: 72 };
  const header = (first: string) => (
    <View style={styles.row} wrap={false}>
      <Text style={[styles.th, styles.grow]}>{first}</Text>
      {fingerprinting.scenarios.map((scenario) => (
        <Text key={scenario.key} style={[styles.th, styles.number, column]}>
          {scenario.name}
        </Text>
      ))}
    </View>
  );
  return (
    <Section title="Fingerprinting">
      {!fingerprinting.measured ? (
        <Text style={styles.muted}>
          Fingerprinting was not measured in this scan.
        </Text>
      ) : !fingerprinting.headline ? (
        <Text>No fingerprinting was seen in the measured visits.</Text>
      ) : (
        <>
          <Text style={{ marginBottom: 6 }}>{fingerprinting.headline}.</Text>
          {fingerprinting.techniques.length > 0 && (
            <View>
              {header("Technique · calls per visit")}
              {fingerprinting.techniques.map((row) => (
                <View key={row.name} style={styles.row} wrap={false}>
                  <Text style={styles.grow}>
                    {row.name}
                    {row.beforeChoice && (
                      <Text style={styles.muted}> · before a choice</Text>
                    )}
                  </Text>
                  {fingerprinting.scenarios.map((scenario) => (
                    <Text key={scenario.key} style={[styles.number, column]}>
                      {row.calls[scenario.key] ?? "–"}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          )}
          {fingerprinting.vendors.length > 0 && (
            <View style={{ marginTop: 8 }}>
              {header("Fingerprinting service · requests per visit")}
              {fingerprinting.vendors.map((row) => (
                <View
                  key={row.name + row.domain}
                  style={styles.row}
                  wrap={false}
                >
                  <Text style={styles.grow}>
                    {row.name}
                    <Text style={styles.muted}>
                      {" "}
                      · {row.domain}
                      {row.beforeChoice ? " · before a choice" : ""}
                    </Text>
                  </Text>
                  {fingerprinting.scenarios.map((scenario) => (
                    <Text key={scenario.key} style={[styles.number, column]}>
                      {row.requests[scenario.key] ?? "–"}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          )}
          {fingerprinting.scripts.length > 0 && (
            <View style={{ marginTop: 8 }} wrap={false}>
              <Text style={styles.h3} minPresenceAhead={60}>
                Scripts that ran these techniques
              </Text>
              {fingerprinting.scripts.map((script) => (
                <Text key={script} style={styles.small}>
                  {script}
                </Text>
              ))}
            </View>
          )}
        </>
      )}
    </Section>
  );
}

function EvidenceList({ data }: { data: ReportPdfData }) {
  if (!data.evidence.length) return null;
  return (
    <Section title={`Evidence (${data.evidence.length})`}>
      {data.evidence.map((row, index) => (
        <View key={row.id} style={styles.card} wrap={false}>
          <View style={{ flexDirection: "row" }}>
            <Text style={[styles.tag, { color: color.muted }]}>
              E{index + 1}
            </Text>
            <Text style={[styles.tag, { color: color.muted }]}>
              {row.kind.toUpperCase()}
            </Text>
            <Text style={[styles.tag, { color: color.muted }]}>
              {formatDate(row.retrievedAt)}
            </Text>
          </View>
          <Text style={{ fontSize: 10, marginTop: 2 }}>{row.title}</Text>
          {row.url && (
            <Link src={row.url} style={[styles.small, { color: color.accent }]}>
              {row.url}
            </Link>
          )}
          <Text style={[styles.small, { marginTop: 3, color: color.text }]}>
            {row.excerpt}
          </Text>
        </View>
      ))}
    </Section>
  );
}

export function ReportPdf({
  data,
  reportUrl,
}: {
  data: ReportPdfData;
  reportUrl: string;
}) {
  const tone = gradeColor[data.score.grade] ?? color.muted;
  return (
    <Document
      title={`DataDeal privacy report: ${data.domain}`}
      author="DataDeal"
      subject={`Privacy report for ${data.domain}, scanned ${formatDate(data.completedAt)}`}
      language="en"
    >
      <Page size="A4" style={styles.page}>
        <View fixed style={styles.footer}>
          <Text>
            DataDeal · {data.domain} · {formatDate(data.completedAt)}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
        <Text style={styles.brand}>DATADEAL PRIVACY REPORT</Text>
        <Text style={styles.domain}>{data.domain}</Text>
        <Text style={styles.meta}>
          Scanned {formatDate(data.completedAt)}
          {data.partial ? " · partial scan" : ""}
          {data.collectedBy === "visitor_browser"
            ? " · collected by a visitor's browser"
            : data.collectedBy === "datadeal_browser"
              ? " · measured in a regular browser"
              : ""}
        </Text>
        <Link src={reportUrl} style={[styles.meta, { color: color.accent }]}>
          {reportUrl}
        </Link>
        <View style={styles.scoreRow} wrap={false}>
          <View style={styles.scoreBox}>
            <Text style={[styles.scoreNumber, { color: tone }]}>
              {data.score.score ?? "–"}
            </Text>
            <Text style={styles.scoreOf}>out of 100</Text>
            <Text style={[styles.grade, { color: tone }]}>
              {data.score.grade}
            </Text>
          </View>
          <View style={styles.verdictBox}>
            <Text style={{ fontSize: 10.5 }}>{data.score.verdict}</Text>
            <Text style={[styles.small, { marginTop: 6 }]}>
              {data.score.confidence} confidence · scan {data.scanId}
            </Text>
          </View>
        </View>
        <ScanSummary data={data} />
        <ScoreBreakdown score={data.score} />
        <Companies data={data} />
        <Findings data={data} />
        <Banner data={data} />
        <Fingerprinting data={data} />
        <EvidenceList data={data} />
      </Page>
    </Document>
  );
}

export function renderReportPdf(data: ReportPdfData, reportUrl: string) {
  registerFont();
  return renderToBuffer(<ReportPdf data={data} reportUrl={reportUrl} />);
}
