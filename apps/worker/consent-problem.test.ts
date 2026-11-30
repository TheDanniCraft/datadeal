import { describe, expect, it } from "vitest";
import { consentProblem } from "./consent-problem";

const homepage = new URL("https://www.example.com/");
const banner = {
  frameUrl: homepage.href,
  text: "Cookies und andere Technologien erlauben?",
  buttons: ["Einwilligung ablehnen", "Mehr Informationen", "OK"],
};

describe("consentProblem", () => {
  it("reports a banner the scanner could not operate", () => {
    expect(
      consentProblem(
        {
          default: "measured",
          accepted: "control_unavailable",
          rejected: "control_unavailable",
        },
        banner,
        homepage,
      ),
    ).toMatchObject({
      kind: "consent_control_missed",
      details: { scenarios: ["accepted", "rejected"], banner },
    });
  });

  it("reports a choice that failed after the button was found", () => {
    expect(
      consentProblem(
        { default: "measured", accepted: "inconclusive", rejected: "measured" },
        undefined,
        homepage,
      ),
    ).toMatchObject({
      kind: "consent_choice_failed",
      details: { outcomes: { accepted: "inconclusive" } },
    });
  });

  it("stays quiet without a banner, after full coverage, or on pay or accept", () => {
    const none = {
      default: "measured",
      accepted: "control_unavailable",
      rejected: "control_unavailable",
    };
    expect(consentProblem(none, undefined, homepage)).toBeUndefined();
    expect(
      consentProblem(
        { default: "measured", accepted: "measured", rejected: "measured" },
        banner,
        homepage,
      ),
    ).toBeUndefined();
    expect(
      consentProblem(
        {
          default: "measured",
          accepted: "measured",
          rejected: "subscription_required",
        },
        banner,
        homepage,
      ),
    ).toBeUndefined();
  });
});
