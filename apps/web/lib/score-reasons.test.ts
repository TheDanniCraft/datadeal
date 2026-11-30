import { expect, it } from "vitest";
import { scoreReasons } from "./score-reasons";

const cost = (
  cost: number,
  extra: Partial<{
    consentPenalty: boolean;
    outsideEu: boolean;
    kind: "item" | "hosting" | "policy" | "fingerprinting";
  }> = {},
) => ({
  itemId: "i" + cost + JSON.stringify(extra),
  label: "Item",
  vendor: null,
  cost,
  consentPenalty: false,
  reason: "Reason",
  evidenceIds: [],
  ...extra,
});

it("files points by reason and adds up to the score", () => {
  const { losses, gains } = scoreReasons({
    score: 58,
    inventoryAssessment: {
      coverage: "Homepage",
      classifiedItems: 4,
      unknownItems: 0,
      costs: [
        cost(15, { consentPenalty: true }),
        cost(15, { kind: "fingerprinting" }),
        cost(13, { outsideEu: true }),
        cost(6),
      ],
      breakdown: { worst: 15, others: 23, otherItems: 3, raw: 62, banner: -2 },
    },
  } as never);
  const lost = losses.reduce((sum, row) => sum + row.points, 0);
  const gained = gains.reduce((sum, row) => sum + row.points, 0);
  expect(100 - lost + gained).toBe(58);
  expect(losses.map((row) => row.reason)).toEqual(
    expect.arrayContaining([
      "before_choice",
      "fingerprinting",
      "outside_eu",
      "tracking",
      "banner",
      "untested",
    ]),
  );
  expect(losses.find((row) => row.reason === "banner")?.points).toBe(2);
});

it("returns nothing without a scored inventory", () => {
  expect(scoreReasons({ score: null } as never)).toEqual({
    losses: [],
    gains: [],
  });
});
