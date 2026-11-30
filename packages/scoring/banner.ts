import type { ConsentBanner, ScanReport } from "@datadeal/contracts";

/**
 * Grades the cookie banner against the fair-banner checklist
 * (docs/consent-banner-analysis.md). Measured facts decide; the AI's wording
 * flag is shown but never costs points.
 */

export type BannerCheckId =
  | "reject_first_layer"
  | "reject_all_exists"
  | "refusing_free"
  | "nothing_pre_ticked"
  | "no_legitimate_interest"
  | "reject_is_button"
  | "equal_look"
  | "reject_works"
  | "essential_is_essential"
  | "change_later"
  | "honest_wording"
  | "fair_banner";

export type BannerCheck = {
  id: BannerCheckId;
  status: "pass" | "fail" | "unmeasured";
  /** Points this check moves the score (negative) or adds (bonus). */
  points: number;
  /** One plain sentence for the report. */
  text: string;
  /** Items the sentence names, each with what it is used for. */
  items?: { name: string; detail: string }[];
};

export const bannerDeductionCap = 10;
/** Added when a banner passes every measured check. */
export const fairBannerBonus = 2;

/** Purposes that are genuinely necessary for the site to work. */
const necessary = new Set(["essential", "security", "consent"]);

function sameItem(declared: string, name: string) {
  const a = declared.toLowerCase().replace(/\*+$/, "");
  const b = name.toLowerCase();
  return a === b || (a.length >= 3 && b.startsWith(a));
}

/** Items the platform calls strictly necessary that our inventory says aren't. */
export function misfiledEssentials(
  banner: ConsentBanner,
  inventory: ScanReport["storageInventory"],
) {
  if (!banner.declaredEssential?.length || !inventory) return undefined;
  const purposes = new Map(
    inventory.classifications.map((row) => [row.itemId, row.purpose]),
  );
  return inventory.storage.filter((item) => {
    const purpose = purposes.get(item.id);
    return (
      purpose &&
      purpose !== "unknown" &&
      !necessary.has(purpose) &&
      banner.declaredEssential!.some((declared) =>
        sameItem(declared, item.name),
      )
    );
  });
}

/** Purposes that need the visitor's consent. */
const consentPurposes = new Set([
  "analytics",
  "advertising",
  "personalization",
  "social",
]);

/**
 * Whether the site sets anything that needs consent. False: a banner that
 * only informs ("no cookies for you today" + close) is fine and costs nothing.
 * Undefined when the inventory isn't classified yet.
 */
export function consentNeeded(
  report: Pick<ScanReport, "storageInventory">,
): boolean | undefined {
  const inventory = report.storageInventory;
  if (!inventory) return undefined;
  const items = inventory.storage.length + inventory.recipients.length;
  if (items && !inventory.classifications.length) return undefined;
  return inventory.classifications.some((row) =>
    consentPurposes.has(row.purpose),
  );
}

export function bannerChecks(
  report: Pick<ScanReport, "consentBanner" | "storageInventory">,
): BannerCheck[] | undefined {
  const banner = report.consentBanner;
  if (!banner) return undefined;
  const needed = consentNeeded(report);
  if (needed === false)
    // Nothing needs consent: the banner can't be unfair about it.
    return [
      {
        id: "reject_first_layer",
        status: "pass",
        points: 0,
        text: "The site sets nothing that needs consent, so there is nothing to refuse.",
      },
    ];
  const path = banner.rejectPath;
  const known = path !== "unknown";
  const reject = banner.controls.find((c) => c.role === "reject_all");
  const accept = banner.controls.find((c) => c.role === "accept_all");
  const checks: BannerCheck[] = [];
  const add = (
    id: BannerCheckId,
    pass: boolean | undefined,
    failPoints: number,
    text: { pass: string; fail: string; unmeasured: string },
  ) =>
    checks.push({
      id,
      status: pass === undefined ? "unmeasured" : pass ? "pass" : "fail",
      points: pass === false ? -failPoints : 0,
      text: pass === undefined ? text.unmeasured : pass ? text.pass : text.fail,
    });

  // 1–3: the reject path. Only the worst of them costs points.
  // A notice-only banner (no_choice) costs points only when the site sets
  // something that needs consent; without a classified inventory it stays open.
  const noChoice = path === "no_choice";
  const noChoiceKnown = noChoice && needed === true;
  const pathCost =
    path === "second_layer"
      ? 3
      : path === "no_reject_all" ||
          path === "not_followed" ||
          path === "subscription" ||
          noChoiceKnown
        ? 6
        : 0;
  add(
    "reject_first_layer",
    known && (!noChoice || noChoiceKnown) ? path === "first_layer" : undefined,
    path === "second_layer" ? pathCost : 0,
    {
      pass: "“Reject all” sits next to “Accept all”: refusing takes one click, like accepting.",
      fail:
        path === "second_layer"
          ? "Refusing takes one click more than accepting: “Reject all” is only in the settings."
          : noChoice
            ? "The banner only informs: it offers OK or close, but no way to refuse."
            : "There is no “Reject all” next to “Accept all”.",
      unmeasured: "The scanner couldn't follow how to refuse.",
    },
  );
  add(
    "reject_all_exists",
    known && path !== "subscription" && (!noChoice || noChoiceKnown)
      ? path === "first_layer" || path === "second_layer"
      : undefined,
    path === "no_reject_all" || path === "not_followed" || noChoiceKnown
      ? pathCost
      : 0,
    {
      pass: "One control refuses everything.",
      fail:
        path === "not_followed"
          ? "Refusing goes deeper than the scanner follows."
          : noChoice
            ? "There is no way to refuse at all, although the site sets things that need consent."
            : "There is no “Reject all”: purposes must be switched off one by one.",
      unmeasured: "Not measured.",
    },
  );
  add(
    "refusing_free",
    known && !noChoice ? path !== "subscription" : undefined,
    6,
    {
      pass: "Refusing is free.",
      fail: "There is no free way to refuse: the alternative to accepting is a paid subscription (“pay or accept”).",
      unmeasured: "Not measured.",
    },
  );

  // 4–5: what is switched on without the visitor's say.
  const toggles = banner.toggles;
  const preTicked =
    (toggles?.preTicked ?? 0) > 0 || (banner.consentedBeforeChoice ?? 0) > 0;
  add(
    "nothing_pre_ticked",
    toggles || banner.consentedBeforeChoice !== undefined
      ? !preTicked
      : undefined,
    3,
    {
      pass: "Optional purposes start switched off.",
      fail: "Optional purposes are switched on before the visitor chooses.",
      unmeasured: "The scanner couldn't see the settings toggles.",
    },
  );
  add(
    "no_legitimate_interest",
    toggles ? toggles.legitimateInterest === 0 : undefined,
    // Shares the −3 with pre-ticked options: one finding, one deduction.
    preTicked ? 0 : 3,
    {
      pass: "No tracking is switched on under “legitimate interest”.",
      fail: "Some purposes are switched on under “legitimate interest” and must be objected to separately.",
      unmeasured: "Not measured.",
    },
  );

  // 6–7: reject must look like a real alternative.
  const look = rejectLook(banner);
  const weakerLink = look === "link";
  const weakerLook = look !== undefined && look !== "link";
  const firstLayerReject = path === "first_layer" && reject && accept;
  add("reject_is_button", firstLayerReject ? !weakerLink : undefined, 2, {
    pass: "“Reject all” is a button, like “Accept all”.",
    fail: "“Reject all” is a plain link next to an “Accept all” button.",
    unmeasured: "Not measured.",
  });
  if (firstLayerReject && (look === "grey" || look === "red"))
    // Colour alone is allowed, but criticised as nudging: it fails our own
    // checklist (no fair-banner bonus) without costing points.
    checks.push({
      id: "equal_look",
      status: "fail",
      points: 0,
      text:
        (look === "grey"
          ? `“${accept!.label}” is highlighted in colour, “${reject!.label}” is grey.`
          : `“${reject!.label}” is coloured red like a warning, “${accept!.label}” green.`) +
        " That is allowed, but data protection authorities and consumer centres criticise it as nudging towards accepting. No points are deducted, but the banner can't count as fair.",
    });
  else
    add(
      "equal_look",
      firstLayerReject ? !weakerLook : undefined,
      weakerLink ? 0 : 2,
      {
        pass: "Both buttons get similar size, contrast and colour.",
        fail: "“Reject all” is made smaller or fainter than “Accept all”.",
        unmeasured: "Not measured.",
      },
    );

  // 8: does rejecting actually work?
  add("reject_works", banner.rejectHonoured, 6, {
    pass: "After “Reject all”, the site recorded no consent to tracking.",
    fail: "After “Reject all”, the site still recorded consent to tracking.",
    unmeasured: "The scanner couldn't read what the site recorded.",
  });

  // 9: "strictly necessary" must mean necessary.
  const misfiled = misfiledEssentials(banner, report.storageInventory);
  add("essential_is_essential", misfiled && misfiled.length === 0, 3, {
    pass: "Everything filed as strictly necessary is necessary.",
    fail:
      "Filed as strictly necessary but used for more" +
      ((misfiled?.length ?? 0) > 4 ? " (first 4 shown):" : ":"),
    unmeasured: "The banner didn't list its strictly necessary items.",
  });
  if (misfiled?.length) {
    const rows = new Map(
      report.storageInventory!.classifications.map((row) => [row.itemId, row]),
    );
    checks[checks.length - 1].items = misfiled.slice(0, 4).map((item) => {
      const row = rows.get(item.id);
      const vendor = row?.vendor ? ` (${row.vendor})` : "";
      return {
        name: item.name,
        detail:
          (row?.reason ?? "") +
          (row
            ? ` Used for: ${purposeLabel[row.purpose] ?? row.purpose}${vendor}.`
            : ""),
      };
    });
  }

  // 10: changing the choice later. The only check that can add points.
  const later = banner.changeLater;
  checks.push({
    id: "change_later",
    status:
      later === "unknown" ? "unmeasured" : later === "none" ? "fail" : "pass",
    points:
      later === "persistent"
        ? 2
        : later === "footer"
          ? 1
          : later === "none"
            ? -2
            : 0,
    text:
      later === "persistent"
        ? "A cookie settings button stays on the page, so the choice is easy to change."
        : later === "footer"
          ? "A link in the footer reopens the cookie settings."
          : later === "none"
            ? "The scanner found no way to change the choice later."
            : "Not measured.",
  });

  // 11: wording, judged by the AI, shown only.
  add(
    "honest_wording",
    banner.pushyWording === undefined ? undefined : !banner.pushyWording,
    0,
    {
      pass: "The wording is neutral.",
      fail: "The wording pressures the visitor to accept.",
      unmeasured: "Not assessed.",
    },
  );

  // A fair banner: refusing is as easy as accepting, and nothing measured
  // fails.
  const fair =
    path === "first_layer" &&
    checks.every((c) => c.status === "pass" || c.status === "unmeasured");
  if (fair)
    checks.push({
      id: "fair_banner",
      status: "pass",
      points: fairBannerBonus,
      text: "Fair banner: it passes every check the scanner could measure.",
    });
  return checks;
}

const purposeLabel: Record<string, string> = {
  analytics: "analytics",
  advertising: "advertising",
  personalization: "personalisation",
  social: "social media",
  functional: "site features",
};

/** The banner's effect on the score: deductions capped at −10, then the bonus. */
export function bannerAdjustment(
  report: Pick<ScanReport, "consentBanner" | "storageInventory">,
) {
  const checks = bannerChecks(report);
  if (!checks) return undefined;
  const deductions = checks
    .filter((c) => c.points < 0)
    .reduce((sum, c) => sum + c.points, 0);
  const bonus = checks
    .filter((c) => c.points > 0)
    .reduce((sum, c) => sum + c.points, 0);
  return Math.max(-bannerDeductionCap, deductions) + bonus;
}

/**
 * How a first-layer "Reject all" is made weaker than "Accept all", if it is:
 * a plain link next to a button, smaller or fainter, a warning red against
 * green, or grey next to a highlighted accept button. Colour alone is allowed
 * but criticised as nudging; a link or a smaller, fainter control is not.
 */
export function rejectLook(
  banner: ConsentBanner,
): "link" | "grey" | "red" | "smaller" | undefined {
  if (banner.rejectPath !== "first_layer") return undefined;
  const reject = banner.controls.find((c) => c.role === "reject_all");
  const accept = banner.controls.find((c) => c.role === "accept_all");
  if (!reject || !accept) return undefined;
  if (reject.element === "link" && accept.element === "button") return "link";
  const area = (c: ConsentBanner["controls"][number]) => c.box.w * c.box.h;
  if (
    area(reject) < area(accept) * 0.7 ||
    (reject.contrast !== undefined && reject.contrast < 3)
  )
    return "smaller";
  if (isRed(reject.background) && isGreen(accept.background)) return "red";
  if (isColourful(accept.background) && !isColourful(reject.background))
    return "grey";
  return undefined;
}

/** One sentence for the scan summary. */
export function bannerSentence(banner: ConsentBanner, needed?: boolean) {
  if (needed === false)
    return "The site sets nothing that needs consent, so its cookie banner only informs.";
  switch (banner.rejectPath) {
    case "first_layer": {
      const look = rejectLook(banner);
      return look === "grey" || look === "red"
        ? "The cookie banner makes rejecting as easy as accepting, but highlights “Accept”."
        : look
          ? "The cookie banner puts “Reject all” next to “Accept all”, but makes it look like the lesser choice."
          : "The cookie banner makes rejecting as easy as accepting.";
    }
    case "second_layer":
      return "The cookie banner makes rejecting harder than accepting: “Reject all” is one layer deeper, in the settings.";
    case "no_reject_all":
    case "not_followed":
      return "The cookie banner makes rejecting hard: there is no “Reject all”, so purposes must be switched off one by one.";
    case "subscription":
      return "The cookie banner offers no free way to refuse, only a paid subscription.";
    case "no_choice":
      return needed
        ? "The cookie banner only informs: it offers no way to refuse, although the site sets things that need consent."
        : undefined;
    default:
      return undefined;
  }
}

function rgb(color?: string) {
  const match = color?.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return match ? match.slice(1, 4).map(Number) : undefined;
}
function isRed(color?: string) {
  const c = rgb(color);
  return Boolean(c && c[0] > 150 && c[0] > c[1] * 1.8 && c[0] > c[2] * 1.8);
}
/** A saturated colour, as opposed to white, black or grey. */
function isColourful(color?: string) {
  const c = rgb(color);
  if (!c || /rgba\([^)]*,\s*0(\.0*)?\)/.test(color ?? "")) return false;
  return Math.max(...c) - Math.min(...c) > 60;
}
function isGreen(color?: string) {
  const c = rgb(color);
  return Boolean(c && c[1] > 120 && c[1] > c[0] * 1.4 && c[1] > c[2] * 1.2);
}
