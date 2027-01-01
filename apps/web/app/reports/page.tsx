import { connection } from "next/server";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { DomainSearch } from "../search";
import { database } from "../../lib/reports";
import { publishedReports } from "../../lib/published-reports";
import { link } from "../../lib/link-style";
import { PageHeader, PageIntro, sectionHeading } from "../page-header";
import {
  LiveFeed,
  ReportRow,
  ReportShelf,
  type ReportItem,
} from "./report-items";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata({
  path: "/reports",
  title: "All reports",
  description:
    "Privacy ratings of websites DataDeal scanned recently, free to open.",
});

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "5 min ago", "3 hours ago", "yesterday". */
function ago(at: Date, now: number) {
  const minutes = Math.round((new Date(at).getTime() - now) / 60_000);
  if (minutes > -60) return relative.format(Math.min(-1, minutes), "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

function Shelf({
  id,
  title,
  description,
  reports,
}: {
  id: string;
  title: string;
  description: string;
  reports: ReportItem[];
}) {
  if (reports.length < 3) return null;
  return (
    <section aria-labelledby={id} className="grid gap-4">
      <div className="grid gap-1">
        <h2 className={sectionHeading} id={id}>
          {title}
        </h2>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <ReportShelf reports={reports} />
    </section>
  );
}

/** Every rated site scanned lately, so new visitors can see what DataDeal finds. */
export default async function ReportsPage() {
  await connection();
  const now = Date.now();
  const reports = (await publishedReports()).flatMap(({ score, ...report }) =>
    score === null ? [] : [{ ...report, score }],
  );
  const item = ({ domain, score, grade }: (typeof reports)[number]) => ({
    domain,
    score,
    grade,
  });
  const byScore = [...reports].sort(
    (a, b) => b.score - a.score || a.domain.localeCompare(b.domain),
  );
  const share = (count: number) =>
    reports.length ? Math.round((count / reports.length) * 100) : 0;
  const facts = [
    [String(reports.length), "sites rated"],
    [
      `${share(reports.filter((r) => r.signals.beforeChoice).length)}%`,
      "track before you choose",
    ],
    [
      `${share(reports.filter((r) => r.signals.advertising).length)}%`,
      "use advertising IDs",
    ],
    [
      `${share(reports.filter((r) => r.signals.outsideEu).length)}%`,
      "send data outside the EU",
    ],
  ] as const;

  return (
    <div className="grid gap-12 py-10 md:gap-16 md:py-16">
      <PageHeader title="All reports">
        <PageIntro>
          Privacy ratings of the sites DataDeal scanned in the last 90 days.
          Every report is free to open.
        </PageIntro>
        <div className="mt-4 grid gap-3">
          <DomainSearch />
          {reports.length > 0 && (
            <p className="text-sm text-muted">
              Not sure what to look up?{" "}
              <a className={link} href="/reports/random" rel="nofollow">
                Open a random report
              </a>
            </p>
          )}
        </div>
      </PageHeader>

      {reports.length ? (
        <>
          <div className="grid gap-3">
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {facts.map(([value, label]) => (
                <div
                  className="grid gap-1 rounded-2xl bg-surface p-4"
                  key={label}
                >
                  <dt className="order-2 text-sm text-muted">{label}</dt>
                  <dd className="order-1 text-2xl font-semibold tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-muted">
              Percentages are shares of the rated sites.
            </p>
          </div>

          <section aria-labelledby="latest" className="grid gap-4">
            <div className="flex items-center gap-3">
              <h2 className={sectionHeading} id="latest">
                Just published
              </h2>
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75 motion-reduce:hidden" />
                <span className="relative inline-flex size-2.5 rounded-full bg-success" />
                <span className="sr-only">Live</span>
              </span>
            </div>
            <LiveFeed
              reports={reports.slice(0, 6).map((report) => ({
                ...item(report),
                ago: ago(report.scannedAt, now),
              }))}
            />
          </section>

          <Shelf
            description="The highest scores among the sites we scanned."
            id="best"
            reports={byScore.slice(0, 12).map(item)}
            title="Best rated"
          />
          <Shelf
            description="The lowest scores among the sites we scanned."
            id="worst"
            reports={byScore.slice(-12).reverse().map(item)}
            title="Lowest rated"
          />
          <Shelf
            description="These sites start tracking before you answer their cookie banner."
            id="before"
            reports={reports
              .filter((report) => report.signals.beforeChoice)
              .slice(0, 12)
              .map(item)}
            title="Tracking before you choose"
          />

          <section aria-labelledby="all" className="grid gap-4">
            <div className="grid gap-1">
              <h2 className={sectionHeading} id="all">
                Every site, A to Z
              </h2>
              <p className="text-sm text-muted">
                Missing one? Search for it at the top and it gets its own
                report.
              </p>
            </div>
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {[...reports]
                .sort((a, b) => a.domain.localeCompare(b.domain))
                .map((report) => (
                  <li key={report.domain}>
                    <ReportRow report={item(report)} />
                  </li>
                ))}
            </ul>
          </section>
        </>
      ) : (
        <EmptyState className="rounded-2xl bg-surface">
          <EmptyState.Header>
            <EmptyState.Title>No reports yet</EmptyState.Title>
            <EmptyState.Description>
              Check a website above to create the first one.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      )}
    </div>
  );
}
