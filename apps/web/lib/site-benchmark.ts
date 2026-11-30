import type { database as reportDatabase } from "./reports";

type Scenario = "default" | "rejected" | "accepted";

/** Sorted values of every published site, per figure. */
export type SiteBenchmark = {
  sites: number;
  score: number[];
  cookies: Record<Scenario, number[]>;
  outside: Record<Scenario, number[]>;
};

/** Below this many sites a comparison says more about the sample than the site. */
export const benchmarkMinimum = 20;

let cached: { at: number; value: SiteBenchmark | undefined } | undefined;

const sorted = (values: number[]) => [...values].sort((a, b) => a - b);

/**
 * Every published site's score and homepage figures, for comparing one
 * report against the rest. Rebuilt at most every 15 minutes.
 */
export async function siteBenchmark(
  database: NonNullable<typeof reportDatabase>,
): Promise<SiteBenchmark | undefined> {
  if (cached && Date.now() - cached.at < 15 * 60_000) return cached.value;
  const [ratings, visits] = await Promise.all([
    database.publishedRatings(),
    database.consentVisitFigures(),
  ]);
  const pick = (scenario: Scenario, key: "cookies" | "outside") =>
    sorted(visits.filter((v) => v.scenario === scenario).map((v) => v[key]));
  // Each figure checks its own sample size; see benchmarkFigure.
  const value: SiteBenchmark = {
    sites: new Set([
      ...ratings.map((r) => r.domain),
      ...visits.map((v) => v.domain),
    ]).size,
    score: sorted(ratings.map((r) => r.score)),
    cookies: {
      default: pick("default", "cookies"),
      rejected: pick("rejected", "cookies"),
      accepted: pick("accepted", "cookies"),
    },
    outside: {
      default: pick("default", "outside"),
      rejected: pick("rejected", "outside"),
      accepted: pick("accepted", "outside"),
    },
  };
  cached = { at: Date.now(), value };
  return value;
}

/** The value in the middle of sorted values. */
export function median(values: number[]) {
  if (!values.length) return 0;
  const middle = values.length >> 1;
  return values.length % 2
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
}

/**
 * Share of sites (0–100) whose value is strictly lower than `value`; ties
 * count half, so a value equal to every other site sits at 50.
 */
export function percentBelow(values: number[], value: number) {
  if (!values.length) return 50;
  let below = 0;
  let same = 0;
  for (const v of values) {
    if (v < value) below++;
    else if (v === value) same++;
  }
  return Math.round(((below + same / 2) / values.length) * 100);
}

export type BenchmarkFigure = {
  value: number;
  median: number;
  /** Share of sites with a lower value, 0–100. */
  below: number;
  /** The scale's end: the 95th percentile or this site, whichever is higher. */
  max: number;
  sites: number;
};

/** One figure of this site set against every published site. */
export function benchmarkFigure(
  values: number[],
  value: number | undefined,
): BenchmarkFigure | undefined {
  if (value === undefined || values.length < benchmarkMinimum) return;
  const high =
    values[Math.min(values.length - 1, Math.floor(values.length * 0.95))];
  return {
    value,
    median: median(values),
    below: percentBelow(values, value),
    max: Math.max(1, high, value),
    sites: values.length,
  };
}

export type ReportBenchmark = {
  sites: number;
  score?: BenchmarkFigure;
  cookies: Partial<Record<Scenario, BenchmarkFigure>>;
  outside: Partial<Record<Scenario, BenchmarkFigure>>;
};

/**
 * This report's figures against every published site: the first homepage
 * visit of each consent choice, the same visit the benchmark reads.
 */
export function reportBenchmark(
  benchmark: SiteBenchmark | undefined,
  report:
    | { evidence: { consentScenario?: string; observation?: unknown }[] }
    | undefined,
  score: number | null | undefined,
): ReportBenchmark | undefined {
  if (!benchmark || !report) return;
  const result: ReportBenchmark = {
    sites: benchmark.sites,
    score: benchmarkFigure(benchmark.score, score ?? undefined),
    cookies: {},
    outside: {},
  };
  for (const scenario of ["default", "rejected", "accepted"] as const) {
    const visit = report.evidence.find(
      (source) =>
        source.consentScenario === scenario &&
        (source.observation as { type?: string } | undefined)?.type ===
          "browser_consent_counts",
    )?.observation as
      { cookies: number; externalDomains: string[] } | undefined;
    if (!visit) continue;
    const cookies = benchmarkFigure(benchmark.cookies[scenario], visit.cookies);
    const outside = benchmarkFigure(
      benchmark.outside[scenario],
      visit.externalDomains.length,
    );
    if (cookies) result.cookies[scenario] = cookies;
    if (outside) result.outside[scenario] = outside;
  }
  const any =
    result.score ||
    Object.keys(result.cookies).length ||
    Object.keys(result.outside).length;
  return any ? result : undefined;
}
