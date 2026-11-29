import { z } from "zod";

/**
 * Browser fingerprinting observed during one measured visit. Both collectors
 * (the worker's Playwright browser and the extension's private scan) record
 * this same shape. Only techniques that matched a typical fingerprinting
 * pattern are listed; ordinary API use (a chart drawn on a canvas, a single
 * media query) is never reported.
 */
export const fingerprintTechnique = z.enum([
  "canvas",
  "webgl",
  "audio",
  "fonts",
  "webrtc",
  "navigator",
  "screen",
  "intl",
  "permissions",
  "media_devices",
  "battery",
  "speech_voices",
  "media_queries",
  "client_rects",
]);
export type FingerprintTechnique = z.infer<typeof fingerprintTechnique>;

/** Techniques that identify a browser on their own. */
export const strongFingerprintTechniques: ReadonlySet<FingerprintTechnique> =
  new Set(["canvas", "webgl", "audio", "fonts", "webrtc"]);

export const fingerprintTechniqueLabel: Readonly<
  Record<FingerprintTechnique, string>
> = {
  canvas: "Canvas fingerprinting",
  webgl: "WebGL graphics card readout",
  audio: "Audio fingerprinting",
  fonts: "Installed-font probing",
  webrtc: "WebRTC local address discovery",
  navigator: "Browser and device property probing",
  screen: "Screen property probing",
  intl: "Locale and time-zone probing",
  permissions: "Permission-state sweep",
  media_devices: "Camera and microphone listing",
  battery: "Battery status readout",
  speech_voices: "Speech voice listing",
  media_queries: "Media-query sweep",
  client_rects: "Element geometry measurement",
};

/** Device-intelligence and bot-detection services seen in network requests. */
export const fingerprintVendor = z.enum([
  "fingerprintjs",
  "threatmetrix",
  "iovation",
  "akamai_bot_manager",
  "perimeterx",
  "datadome",
  "sift",
  "forter",
  "kount",
  "signifyd",
  "riskified",
  "arkose_labs",
  "seon",
  "biocatch",
  "nudata",
  "castle",
]);
export type FingerprintVendor = z.infer<typeof fingerprintVendor>;

export const fingerprintVendorLabel: Readonly<
  Record<FingerprintVendor, string>
> = {
  fingerprintjs: "Fingerprint (FingerprintJS)",
  threatmetrix: "ThreatMetrix (LexisNexis)",
  iovation: "iovation (TransUnion)",
  akamai_bot_manager: "Akamai Bot Manager",
  perimeterx: "HUMAN (PerimeterX)",
  datadome: "DataDome",
  sift: "Sift",
  forter: "Forter",
  kount: "Kount",
  signifyd: "Signifyd",
  riskified: "Riskified",
  arkose_labs: "Arkose Labs",
  seon: "SEON",
  biocatch: "BioCatch",
  nudata: "NuData (Mastercard)",
  castle: "Castle",
};

const phase = z.enum(["before_choice", "after_choice"]);
const host = z
  .string()
  .max(253)
  .regex(/^[a-z0-9.-]+$/);

/** A calling script, reduced to origin and path (no query or fragment). */
const scriptUrl = z
  .url()
  .max(300)
  .refine((url) => /^https?:\/\/[^?#]+$/i.test(url));

export const browserFingerprinting = z.strictObject({
  /** The probe ran in the visited top-level document. */
  instrumented: z.boolean(),
  techniques: z
    .array(
      z.strictObject({
        technique: fingerprintTechnique,
        /** When the technique first met its threshold in this visit. */
        firstSeen: phase,
        /** API calls counted for this technique by the flagged scripts. */
        calls: z.number().int().nonnegative(),
        scripts: z.array(scriptUrl).max(5),
        /** Some calls could not be attributed to a script URL. */
        unattributed: z.boolean().optional(),
      }),
    )
    .max(fingerprintTechnique.options.length),
  vendors: z
    .array(
      z.strictObject({
        vendor: fingerprintVendor,
        domain: host,
        firstSeen: phase,
        requests: z.number().int().positive(),
      }),
    )
    .max(fingerprintVendor.options.length),
});
export type BrowserFingerprinting = z.infer<typeof browserFingerprinting>;

/** True when a visit showed fingerprinting or a fingerprinting vendor. */
export const fingerprintingObserved = (value?: BrowserFingerprinting) =>
  !!value && (value.techniques.length > 0 || value.vendors.length > 0);
