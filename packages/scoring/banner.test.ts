import { describe, expect, it } from "vitest";
import type { ConsentBanner } from "@datadeal/contracts";
import {
  bannerAdjustment,
  bannerChecks,
  bannerSentence,
  consentNeeded,
} from "./banner";

const box = { x: 0.3, y: 0.8, w: 0.15, h: 0.05 };
function banner(overrides: Partial<ConsentBanner> = {}): ConsentBanner {
  return {
    tcf: true,
    placement: "bottom",
    box: { x: 0, y: 0.7, w: 1, h: 0.3 },
    blocksPage: false,
    text: "We use cookies.",
    controls: [
      {
        label: "Accept all",
        role: "accept_all",
        element: "button",
        box,
        contrast: 7,
      },
      {
        label: "Reject all",
        role: "reject_all",
        element: "button",
        box,
        contrast: 7,
      },
    ],
    rejectPath: "first_layer",
    rejectSteps: ["Reject all"],
    consentedBeforeChoice: 0,
    rejectHonoured: true,
    changeLater: "persistent",
    ...overrides,
  };
}
const adjust = (b: ConsentBanner) =>
  bannerAdjustment({ consentBanner: b, storageInventory: undefined });
const status = (b: ConsentBanner, id: string) =>
  bannerChecks({ consentBanner: b, storageInventory: undefined })?.find(
    (c) => c.id === id,
  )?.status;

describe("cookie banner grading", () => {
  it("gives a fair banner with a lasting settings button +2 and the fair bonus", () => {
    expect(adjust(banner())).toBe(2 + 2);
    expect(status(banner(), "fair_banner")).toBe("pass");
    expect(bannerSentence(banner())).toMatch(/as easy as accepting/);
  });

  it("counts only the kind of reject path, never the number of toggles", () => {
    const deep = (total: number) =>
      banner({
        rejectPath: "no_reject_all",
        rejectSteps: ["Settings", "Switch optional purposes off", "Save"],
        toggles: { total, preTicked: total, legitimateInterest: 0 },
        changeLater: "unknown",
      });
    expect(adjust(deep(3))).toBe(adjust(deep(300)));
    // No reject-all (−6) and pre-ticked purposes (−3).
    expect(adjust(deep(3))).toBe(-9);
  });

  it("charges one extra layer less than no reject-all", () => {
    expect(
      adjust(banner({ rejectPath: "second_layer", changeLater: "unknown" })),
    ).toBe(-3);
  });

  it("treats pay or accept as no free way to refuse", () => {
    const pay = banner({
      rejectPath: "subscription",
      rejectSteps: [],
      rejectHonoured: undefined,
      changeLater: "footer",
    });
    expect(status(pay, "refusing_free")).toBe("fail");
    expect(adjust(pay)).toBe(-6 + 1);
  });

  it("caps deductions at −10 before the bonus", () => {
    const worst = banner({
      rejectPath: "no_reject_all",
      toggles: { total: 5, preTicked: 5, legitimateInterest: 2 },
      rejectHonoured: false,
      changeLater: "persistent",
    });
    expect(adjust(worst)).toBe(-10 + 2);
  });

  it("marks a weaker reject link and an ignored reject", () => {
    const weak = banner({
      controls: [
        { label: "Accept all", role: "accept_all", element: "button", box },
        {
          label: "Reject all",
          role: "reject_all",
          element: "link",
          box: { ...box, w: 0.05 },
        },
      ],
      rejectHonoured: false,
      changeLater: "unknown",
    });
    expect(status(weak, "reject_is_button")).toBe("fail");
    expect(status(weak, "reject_works")).toBe("fail");
    expect(adjust(weak)).toBe(-2 - 6);
  });

  it("finds tracking filed as strictly necessary", () => {
    const report = {
      consentBanner: banner({ declaredEssential: ["_ga", "session"] }),
      storageInventory: {
        version: 1 as const,
        storage: [
          {
            id: "st-000000000001",
            mechanism: "cookie" as const,
            name: "_ga_ABC123",
            scope: "same_site" as const,
            lifetime: "persistent" as const,
            value: { length: "medium", shape: "token", identifierLike: true },
            phases: ["after_reject" as const],
            evidenceIds: ["e1"],
          },
        ],
        recipients: [],
        truncated: false,
        classifications: [
          {
            itemId: "st-000000000001",
            purpose: "analytics" as const,
            controller: "processor" as const,
            vendor: "Google",
            confidence: "high",
            reason: "Google Analytics visitor ID.",
            basis: "known_convention" as const,
          },
        ],
      },
    } as unknown as Parameters<typeof bannerChecks>[0];
    const check = bannerChecks(report)?.find(
      (c) => c.id === "essential_is_essential",
    );
    expect(check).toMatchObject({ status: "fail", points: -3 });
    expect(check?.items).toEqual([
      {
        name: "_ga_ABC123",
        detail: "Google Analytics visitor ID. Used for: analytics (Google).",
      },
    ]);
  });

  it("doesn't punish a notice-only banner on a site that needs no consent", () => {
    const notice = banner({
      controls: [{ label: "Close", role: "close", element: "button", box }],
      rejectPath: "no_choice",
      rejectSteps: [],
      changeLater: "none",
    });
    const clean = {
      version: 1 as const,
      storage: [],
      recipients: [],
      truncated: false,
      classifications: [],
    };
    const report = { consentBanner: notice, storageInventory: clean } as never;
    expect(consentNeeded(report)).toBe(false);
    expect(bannerAdjustment(report)).toBe(0);
    expect(bannerSentence(notice, false)).toMatch(/nothing that needs consent/);
    // Unknown inventory: the notice stays open, not punished.
    expect(adjust(notice)).toBe(-2);
  });

  it("flags a coloured accept and a grey reject as a nudge, at no cost", () => {
    const otto = banner({
      controls: [
        {
          label: "Einwilligung ablehnen",
          role: "reject_all",
          element: "button",
          box,
          background: "rgb(230, 230, 230)",
          contrast: 12,
        },
        {
          label: "OK",
          role: "accept_all",
          element: "button",
          box,
          background: "rgb(220, 0, 30)",
          contrast: 5,
        },
      ],
      changeLater: "unknown",
    });
    expect(status(otto, "equal_look")).toBe("fail");
    // No deduction, but no fair-banner bonus either.
    expect(adjust(otto)).toBe(0);
    expect(status(otto, "fair_banner")).toBeUndefined();
    expect(bannerSentence(otto)).toMatch(/highlights “Accept”/);
  });
});
