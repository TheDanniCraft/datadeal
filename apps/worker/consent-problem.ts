import type { ScanProblemDetails, ScanProblemKind } from "@datadeal/database";
import type { RejectPath } from "@datadeal/contracts";
import type { ConsentBanner } from "./consent-observation";

type Coverage = Record<"default" | "accepted" | "rejected", string>;

/**
 * Whether a homepage scan should be reported to staff: a cookie choice the
 * scanner could not make although it saw a banner, or a choice that failed
 * after the button was found. Pay or accept ("subscription_required") has no
 * reject button to find, so it is not a scanner problem.
 */
export function consentProblem(
  coverage: Coverage,
  banner: ConsentBanner | undefined,
  homepage: URL,
  rejectPath?: RejectPath,
): { kind: ScanProblemKind; details: ScanProblemDetails } | undefined {
  if (coverage.default !== "measured") return undefined;
  const failed = (["accepted", "rejected"] as const).filter(
    (scenario) =>
      (coverage[scenario] === "control_unavailable" ||
        coverage[scenario] === "inconclusive") &&
      // A notice-only banner has no reject button to find.
      !(scenario === "rejected" && rejectPath === "no_choice"),
  );
  if (!failed.length) return undefined;
  const inconclusive = failed.some(
    (scenario) => coverage[scenario] === "inconclusive",
  );
  // No banner and no button: most likely the site asks for no consent.
  if (!inconclusive && !banner) return undefined;
  return {
    kind: inconclusive ? "consent_choice_failed" : "consent_control_missed",
    details: {
      scenarios: failed,
      outcomes: Object.fromEntries(
        failed.map((scenario) => [scenario, coverage[scenario]]),
      ),
      ...(banner && { banner }),
      homepage: homepage.href,
    },
  };
}
