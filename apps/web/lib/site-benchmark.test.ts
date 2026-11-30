import { describe, expect, it } from "vitest";
import {
  benchmarkFigure,
  median,
  percentBelow,
  reportBenchmark,
  type SiteBenchmark,
} from "./site-benchmark";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("site benchmark", () => {
  it("finds the middle of sorted values", () => {
    expect(median([1, 2, 3])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBe(0);
  });

  it("counts ties as half below", () => {
    expect(percentBelow([1, 2, 3, 4], 5)).toBe(100);
    expect(percentBelow([1, 2, 3, 4], 0)).toBe(0);
    expect(percentBelow([5, 5, 5, 5], 5)).toBe(50);
  });

  it("needs enough sites before comparing", () => {
    expect(benchmarkFigure(range(19), 3)).toBeUndefined();
    expect(benchmarkFigure(range(20), 3)).toMatchObject({
      value: 3,
      median: 9.5,
      below: 18,
      sites: 20,
    });
  });

  it("stretches the scale to a site beyond the 95th percentile", () => {
    expect(benchmarkFigure(range(40), 90)?.max).toBe(90);
    expect(benchmarkFigure(range(40), 2)?.max).toBe(38);
  });

  it("reads each choice's first homepage visit", () => {
    const values = range(30);
    const benchmark: SiteBenchmark = {
      sites: 30,
      score: values,
      cookies: { default: values, rejected: [], accepted: values },
      outside: { default: values, rejected: [], accepted: values },
    };
    const visit = (
      consentScenario: string,
      cookies: number,
      externalDomains: string[],
    ) => ({
      consentScenario,
      observation: { type: "browser_consent_counts", cookies, externalDomains },
    });
    const result = reportBenchmark(
      benchmark,
      {
        evidence: [
          visit("accepted", 27, ["a.com", "b.com"]),
          visit("accepted", 99, []),
          visit("rejected", 10, []),
          { observation: { type: "dns_cname" } },
        ],
      },
      58,
    );
    expect(result?.score?.value).toBe(58);
    expect(result?.cookies.accepted?.value).toBe(27);
    expect(result?.outside.accepted?.value).toBe(2);
    // Too few sites measured after rejecting: no comparison.
    expect(result?.cookies.rejected).toBeUndefined();
    expect(result?.cookies.default).toBeUndefined();
  });
});
