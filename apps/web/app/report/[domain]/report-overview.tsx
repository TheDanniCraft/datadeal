"use client";

import { Card, Meter } from "@heroui/react";
import { linkVariants } from "@heroui/styles";
import type { PublishedScoring } from "@datadeal/contracts";
import type {
  CompanyFinding,
  CompanyPurpose,
} from "../../../lib/company-findings";
import { scoreReasons } from "../../../lib/score-reasons";
import type {
  BenchmarkFigure,
  ReportBenchmark,
} from "../../../lib/site-benchmark";

type Visit = {
  scenario: "default" | "rejected" | "accepted";
  outside: number;
  cookies: number;
};

// Ordered by how much the purpose costs a visitor: darkest = worst.
const purposeOrder: [CompanyPurpose, string, string][] = [
  ["advertising", "Advertising", "var(--chart-1)"],
  ["analytics", "Analytics", "var(--chart-2)"],
  ["unknown", "Unidentified", "var(--chart-3)"],
  ["hosting", "Hosting", "var(--chart-4)"],
  ["needed", "Needed for the site", "var(--chart-5)"],
];

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <Card className="grid content-start gap-1">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-2xl leading-none font-semibold tabular-nums">
        {value}
      </dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </Card>
  );
}

function Panel({
  title,
  subtitle,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Card
      className={"flex flex-col gap-4 sm:p-5" + (wide ? " md:col-span-2" : "")}
    >
      <div>
        <Card.Title className="m-0 font-semibold">{title}</Card.Title>
        {subtitle && (
          <Card.Description className="m-0 text-xs">
            {subtitle}
          </Card.Description>
        )}
      </div>
      {children}
    </Card>
  );
}

/** Horizontal bars with the value written at the end. */
function Bars({
  rows,
  max,
  format = String,
}: {
  rows: {
    key: string;
    label: string;
    value: number;
    title?: string;
    /** Points gained: signed "+" and green. */
    gain?: boolean;
  }[];
  max: number;
  format?: (value: number) => string;
}) {
  return (
    <ul className="grid list-none gap-2 p-0">
      {rows.map((row) => (
        <li
          key={row.key}
          className="grid grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-xs"
          title={row.title}
        >
          <span className="truncate text-foreground">{row.label}</span>
          <Meter
            aria-label={row.label}
            size="sm"
            color={row.gain ? "success" : "accent"}
            value={max ? Math.max(3, (row.value / max) * 100) : 0}
            valueLabel={row.gain ? "+" + row.value : format(row.value)}
          >
            <Meter.Track>
              <Meter.Fill />
            </Meter.Track>
          </Meter>
          <span
            className={
              "min-w-8 text-right font-medium tabular-nums" +
              (row.gain ? " text-success" : "")
            }
          >
            {row.gain ? "+" + row.value : format(row.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Figure = Pick<BenchmarkFigure, "value" | "max"> &
  Partial<Pick<BenchmarkFigure, "median" | "below">>;

/**
 * One figure on a scale: a dot for this site and, when other sites are
 * known, a tick for the typical one. The dot is green when this site does
 * better than the typical site, amber when a little worse, red when worse
 * than three in four sites.
 */
function Standing({
  label,
  figure,
  higherIsBetter = false,
  words,
  format = String,
  size = "md",
}: {
  label: string;
  figure: Figure;
  higherIsBetter?: boolean;
  /** How this site compares, e.g. ["More cookies", "Fewer cookies"]. */
  words: [string, string];
  format?: (value: number) => string;
  size?: "sm" | "md";
}) {
  const { value, median, below, max } = figure;
  const position = (n: number) => Math.min(100, (n / max) * 100);
  const known = median !== undefined && below !== undefined;
  const above = (below ?? 50) >= 50;
  const share = above ? (below ?? 50) : 100 - (below ?? 50);
  const better =
    !known || value === median ? null : higherIsBetter === value > median;
  const tone =
    better === null
      ? "var(--accent)"
      : better
        ? "var(--success)"
        : share >= 75
          ? "var(--danger)"
          : "var(--warning)";
  return (
    <li className="grid content-start gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className={size === "sm" ? "text-xs text-muted" : "text-sm"}>
          {label}
        </span>
        <span
          className={
            "leading-none font-semibold tabular-nums " +
            (size === "sm" ? "text-base" : "text-lg")
          }
          style={{ color: known ? tone : undefined }}
        >
          {format(value)}
        </span>
      </div>
      <div
        className="relative h-1.5 rounded-full bg-default"
        role="img"
        aria-label={
          `${label}: ${format(value)}` +
          (known ? `, typical site ${format(Math.round(median))}` : "")
        }
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 rounded-full opacity-35"
          style={{ width: position(value) + "%", background: tone }}
        />
        {known && (
          <span
            aria-hidden="true"
            className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground/60"
            style={{ left: position(median) + "%" }}
          />
        )}
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--surface)]"
          style={{ left: position(value) + "%", background: tone }}
        />
      </div>
      {known && (
        <p className="text-xs text-muted">
          Typical {format(Math.round(median))}
          {share > 50 && (
            <>
              {" · "}
              {above ? words[0] : words[1]} than {share}% of sites
            </>
          )}
        </p>
      )}
    </li>
  );
}

const choiceColumns = [
  ["default", "Before you choose"],
  ["rejected", "After rejecting"],
  ["accepted", "After accepting all"],
] as const;

/**
 * The report at a glance: counts first, then where the points go, how the
 * site compares with others, what the cookie choice changes and why
 * companies get data.
 */
export function ReportOverview({
  companies,
  visits,
  headline,
  score,
  benchmark,
  choiceNote,
}: {
  score?: Pick<PublishedScoring, "score" | "inventoryAssessment">;
  benchmark?: ReportBenchmark;
  /** What changed after the consent choice, in words. */
  choiceNote?: string;
  companies: CompanyFinding[];
  visits: Visit[];
  headline?: { cookies: number; outside: number };
}) {
  const outside = companies.filter((c) => !c.firstParty);
  const ads = companies.filter((c) => c.purpose === "advertising").length;
  const outsideEu = companies.filter((c) => c.outsideEu).length;
  const reasons = score ? scoreReasons(score) : { losses: [], gains: [] };
  const purposeCounts = purposeOrder
    .map(([purpose, label, color]) => ({
      purpose,
      label,
      color,
      count: companies.filter((c) => c.purpose === purpose).length,
    }))
    .filter(({ count }) => count > 0);
  const measured = choiceColumns.flatMap(([scenario, label]) => {
    const visit = visits.find((v) => v.scenario === scenario);
    return visit ? [{ ...visit, label }] : [];
  });
  if (!companies.length && !headline) return null;
  const outsideFormat = (value: number) =>
    value >= 20 ? "20+" : String(value);
  // One scale per figure across the three visits, so the columns compare.
  const scale = (key: "cookies" | "outside") =>
    Math.max(
      1,
      ...measured.map((visit) => visit[key]),
      ...measured.map((visit) => benchmark?.[key][visit.scenario]?.max ?? 0),
    );
  const headlineStandings = [
    benchmark?.score && (
      <Standing
        key="score"
        label="Privacy score"
        figure={{ ...benchmark.score, max: 100 }}
        higherIsBetter
        words={["Higher", "Lower"]}
      />
    ),
    benchmark?.cookies.accepted && (
      <Standing
        key="cookies"
        label="Cookies after accepting all"
        figure={benchmark.cookies.accepted}
        words={["More cookies", "Fewer cookies"]}
      />
    ),
    benchmark?.outside.accepted && (
      <Standing
        key="outside"
        label="Outside domains after accepting all"
        figure={benchmark.outside.accepted}
        words={["More domains", "Fewer domains"]}
        format={outsideFormat}
      />
    ),
  ].filter(Boolean);

  return (
    <section aria-label="Report at a glance" className="grid gap-3">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          label="Companies"
          value={String(outside.length || (headline?.outside ?? 0))}
          note={
            companies.length ? "besides the site itself" : "outside domains"
          }
        />
        <Tile
          label="Advertising"
          value={String(ads)}
          note={ads === 1 ? "company" : "companies"}
        />
        <Tile
          label="Outside the EU"
          value={String(outsideEu)}
          note={outsideEu === 1 ? "company" : "companies"}
        />
        <Tile
          label="Cookies"
          value={headline ? String(headline.cookies) : "–"}
          note="after Accept all"
        />
      </dl>

      <div className="grid gap-3 md:grid-cols-2">
        {reasons.losses.length > 0 && (
          <Panel title="Where the points go" wide={!headlineStandings.length}>
            <Bars
              max={Math.max(
                ...[...reasons.losses, ...reasons.gains].map(
                  (row) => row.points,
                ),
              )}
              format={(value) => "−" + value}
              rows={[
                ...reasons.losses.map((row) => ({
                  key: row.reason,
                  label: row.label,
                  value: row.points,
                })),
                ...reasons.gains.map((row) => ({
                  key: "gain-" + row.reason,
                  label: row.label,
                  value: row.points,
                  gain: true,
                })),
              ]}
            />
            <a
              className={linkVariants().base({
                className: "mt-auto text-xs",
              })}
              href="#score-breakdown"
            >
              How the score was calculated
            </a>
          </Panel>
        )}

        {benchmark && headlineStandings.length > 0 && (
          <Panel
            title="Compared with other sites"
            subtitle={`${benchmark.sites} sites scanned by DataDeal`}
            wide={!reasons.losses.length}
          >
            <ul className="grid list-none gap-4 p-0">{headlineStandings}</ul>
          </Panel>
        )}

        {measured.length > 1 && (
          <Panel
            title="What your cookie choice changes"
            subtitle={
              benchmark
                ? "The line marks the typical site after the same choice."
                : undefined
            }
            wide
          >
            <ul
              className={
                "grid list-none gap-x-6 gap-y-5 p-0 " +
                (measured.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")
              }
            >
              {measured.map((visit) => (
                <li
                  key={visit.scenario}
                  className="grid content-start gap-3 sm:border-s sm:border-separator sm:ps-6 sm:first:border-s-0 sm:first:ps-0"
                >
                  <p className="text-sm font-semibold">{visit.label}</p>
                  <ul className="grid list-none gap-3 p-0">
                    <Standing
                      size="sm"
                      label="Cookies"
                      figure={{
                        ...benchmark?.cookies[visit.scenario],
                        value: visit.cookies,
                        max: scale("cookies"),
                      }}
                      words={["More", "Fewer"]}
                    />
                    <Standing
                      size="sm"
                      label="Outside domains"
                      figure={{
                        ...benchmark?.outside[visit.scenario],
                        value: visit.outside,
                        max: scale("outside"),
                      }}
                      words={["More", "Fewer"]}
                      format={outsideFormat}
                    />
                  </ul>
                </li>
              ))}
            </ul>
            {choiceNote && <p className="text-xs text-muted">{choiceNote}</p>}
          </Panel>
        )}

        {purposeCounts.length > 0 && (
          <Panel title="Why companies get your data" wide>
            <div
              className="flex h-3 gap-0.5 overflow-hidden rounded-full"
              role="img"
              aria-label={purposeCounts
                .map(({ label, count }) => `${label}: ${count}`)
                .join(", ")}
            >
              {purposeCounts.map(({ purpose, color, count }) => (
                <span
                  key={purpose}
                  className="h-full first:rounded-s-full last:rounded-e-full"
                  style={{ flexGrow: count, background: color }}
                />
              ))}
            </div>
            <ul className="flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-xs">
              {purposeCounts.map(({ purpose, label, color, count }) => (
                <li key={purpose} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: color }}
                  />
                  <span className="truncate">{label}</span>
                  <span className="font-medium tabular-nums">{count}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </section>
  );
}
