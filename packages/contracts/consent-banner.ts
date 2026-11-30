import { z } from "zod";

/** A box as shares of the viewport (0–1), so it can be redrawn at any size. */
const box = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0).max(1),
  h: z.number().min(0).max(1),
});

const cssColor = z.string().max(40);

export const consentControlRole = z.enum([
  "accept_all",
  "reject_all",
  "settings",
  "save_choices",
  "subscribe",
  "close",
  "other",
]);
export type ConsentControlRole = z.infer<typeof consentControlRole>;

export const consentBannerControl = z.object({
  label: z.string().min(1).max(80),
  role: consentControlRole,
  /** A button, or a plain text link. */
  element: z.enum(["button", "link"]),
  box,
  background: cssColor.optional(),
  color: cssColor.optional(),
  /** WCAG contrast ratio of the label against its background. */
  contrast: z.number().min(1).max(21).optional(),
  fontSize: z.number().min(0).max(200).optional(),
});
export type ConsentBannerControl = z.infer<typeof consentBannerControl>;

/** How a visitor refuses everything. Only the kind of path counts. */
export const rejectPath = z.enum([
  // "Reject all" next to "Accept all".
  "first_layer",
  // Settings → Reject all: one click more than accepting.
  "second_layer",
  // Switch purposes off one by one, two or more layers deep, or "Save" with
  // everything pre-ticked.
  "no_reject_all",
  // Pay or accept: a subscription is the alternative.
  "subscription",
  // A notice only ("by using the site you accept cookies" + OK/close):
  // there is nothing to refuse with.
  "no_choice",
  // Deeper than the scanner follows.
  "not_followed",
  "unknown",
]);
export type RejectPath = z.infer<typeof rejectPath>;

/**
 * The cookie banner as the scanner saw it on the first visit: structured data,
 * never a screenshot, so the report can redraw it and grade it.
 */
export const consentBanner = z.object({
  /** Consent platform recognised from the page, e.g. "OneTrust". */
  platform: z.string().max(40).optional(),
  /** The page exposes the IAB consent interface (__tcfapi). */
  tcf: z.boolean(),
  placement: z.enum(["bottom", "top", "center", "corner", "inline"]),
  box,
  /** Covers the page or locks scrolling until a choice is made. */
  blocksPage: z.boolean(),
  heading: z.string().max(160).optional(),
  text: z.string().max(600),
  /** How the banner's text is aligned, for the reconstruction. */
  textAlign: z.enum(["left", "center", "right"]).optional(),
  background: cssColor.optional(),
  controls: z.array(consentBannerControl).max(12),
  rejectPath,
  /** The controls pressed to refuse, in order. */
  rejectSteps: z.array(z.string().max(80)).max(6),
  /** Optional toggles on the settings layer. */
  toggles: z
    .object({
      total: z.number().int().nonnegative(),
      preTicked: z.number().int().nonnegative(),
      legitimateInterest: z.number().int().nonnegative(),
    })
    .optional(),
  /** Tracking purposes the site recorded as consented before any choice. */
  consentedBeforeChoice: z.number().int().nonnegative().optional(),
  /**
   * After "Reject all": whether the site still recorded consent to tracking
   * purposes. Only set when the click was certain (two sources agreed).
   */
  rejectHonoured: z.boolean().optional(),
  /** Item names the platform files as strictly necessary. */
  declaredEssential: z.array(z.string().max(120)).max(200).optional(),
  /** How the choice can be revisited after it was made. */
  changeLater: z.enum(["persistent", "footer", "none", "unknown"]),
  /** Guilt or pressure in the wording (AI flag; never costs points). */
  pushyWording: z.boolean().optional(),
});
export type ConsentBanner = z.infer<typeof consentBanner>;
