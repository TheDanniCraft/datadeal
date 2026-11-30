import type { PublishedScoring } from "@datadeal/contracts";

type Assessment = NonNullable<PublishedScoring["inventoryAssessment"]>;
type Cost = Assessment["costs"][number];

export type ScoreReason =
  | "fingerprinting"
  | "before_choice"
  | "outside_eu"
  | "tracking"
  | "hosting"
  | "policy"
  | "banner"
  | "untested";

export const scoreReasonLabels: Record<ScoreReason, string> = {
  fingerprinting: "Browser fingerprinting",
  before_choice: "Tracking before you choose",
  outside_eu: "Data sent outside the EU",
  tracking: "Tracking and sharing",
  hosting: "Hosting",
  policy: "Gaps in the privacy policy",
  banner: "Cookie banner",
  untested: "Parts we couldn't test",
};

/** The one reason an item is filed under, most serious first. */
function reasonOf(cost: Cost): ScoreReason {
  if (cost.kind === "fingerprinting") return "fingerprinting";
  if (cost.consentPenalty) return "before_choice";
  if (cost.outsideEu) return "outside_eu";
  if (cost.kind === "hosting") return "hosting";
  if (cost.kind === "policy") return "policy";
  return "tracking";
}

/** Whole numbers that keep their shares and add up to `total` exactly. */
function apportion(weights: number[], total: number) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const whole = exact.map(Math.floor);
  let left = total - whole.reduce((a, b) => a + b, 0);
  const order = exact
    .map((value, index) => [value - Math.floor(value), index] as const)
    .sort((a, b) => b[0] - a[0]);
  for (const [, index] of order) {
    if (left <= 0) break;
    whole[index]++;
    left--;
  }
  return whole;
}

/**
 * Where the score's points went, by reason. Items combine (the largest in
 * full, the rest at most 30), so each reason gets its share of the points the
 * items actually cost; the banner and untested parts are added as they are.
 * Losses add up to 100 minus the score, less any gains.
 */
export function scoreReasons(
  score: Pick<PublishedScoring, "score" | "inventoryAssessment">,
): {
  losses: { reason: ScoreReason; label: string; points: number }[];
  gains: { reason: ScoreReason; label: string; points: number }[];
} {
  const assessment = score.inventoryAssessment;
  if (!assessment || score.score === null) return { losses: [], gains: [] };
  const exact = assessment.breakdown;
  const raw = Math.round(
    exact?.raw ??
      100 -
        Math.min(
          100,
          assessment.costs.reduce((a, c) => a + c.cost, 0),
        ),
  );
  const banner = exact?.banner ?? 0;
  const pull = score.score - raw - banner;
  const weights = new Map<ScoreReason, number>();
  for (const cost of assessment.costs)
    weights.set(reasonOf(cost), (weights.get(reasonOf(cost)) ?? 0) + cost.cost);
  const reasons = [...weights.keys()];
  const points = apportion(
    reasons.map((reason) => weights.get(reason)!),
    100 - raw,
  );
  const losses = reasons.map((reason, index) => ({
    reason,
    label: scoreReasonLabels[reason],
    points: points[index],
  }));
  const gains: typeof losses = [];
  for (const [reason, value] of [
    ["banner", banner],
    ["untested", pull],
  ] as const) {
    if (value < 0)
      losses.push({ reason, label: scoreReasonLabels[reason], points: -value });
    if (value > 0)
      gains.push({ reason, label: scoreReasonLabels[reason], points: value });
  }
  return {
    losses: losses
      .filter((row) => row.points > 0)
      .sort((a, b) => b.points - a.points),
    gains,
  };
}
