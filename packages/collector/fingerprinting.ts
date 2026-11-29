import { getDomain, parse } from "tldts";
import {
  strongFingerprintTechniques,
  type BrowserFingerprinting,
  type FingerprintTechnique,
  type FingerprintVendor,
} from "@datadeal/contracts/fingerprinting";
import type { ProbeCounts, ProbeFrame } from "./fingerprint-probe";

export {
  fingerprintProbeSource,
  readFingerprintProbe,
  readFingerprintProbeSource,
  type ProbeCounts,
  type ProbeFrame,
} from "./fingerprint-probe";

type Phase = "before_choice" | "after_choice";

/** A count from the page, which can tamper with the probe: whole and bounded. */
const n = (counts: ProbeCounts, key: keyof ProbeCounts) => {
  const value = Number(counts?.[key]);
  return Number.isFinite(value) && value > 0
    ? Math.min(Math.floor(value), 1e9)
    : 0;
};

/**
 * When one calling script's counts match a typical fingerprinting pattern.
 * Thresholds are conservative: a chart drawn on a canvas, a responsive
 * layout's media queries or an analytics tag reading the screen size do not
 * reach them.
 */
export const fingerprintRules: Readonly<
  Record<FingerprintTechnique, (counts: ProbeCounts) => boolean>
> = {
  // A hidden canvas with text plus shapes, colours or effects, read back.
  canvas: (c) => n(c, "canvas_hidden_readback") >= 1,
  // The unmasked GPU vendor/renderer together with another WebGL probe, or a
  // hidden WebGL render read back next to the extension list.
  webgl: (c) =>
    (n(c, "webgl_unmasked") >= 1 &&
      (n(c, "webgl_extensions") >= 1 ||
        n(c, "webgl_precision") >= 1 ||
        n(c, "webgl_params") >= 5)) ||
    (n(c, "webgl_readback") >= 1 && n(c, "webgl_extensions") >= 1),
  audio: (c) => n(c, "audio_fingerprint") >= 1,
  // Font lists used for fingerprinting test dozens to hundreds of families.
  fonts: (c) => n(c, "font_families") >= 20,
  webrtc: (c) =>
    n(c, "rtc_offer") >= 1 &&
    n(c, "rtc_local") >= 1 &&
    n(c, "rtc_remote") === 0 &&
    n(c, "rtc_media") === 0 &&
    n(c, "get_user_media") === 0,
  navigator: (c) => n(c, "navigator_props") >= 7,
  screen: (c) => n(c, "screen_props") >= 6,
  intl: (c) => n(c, "intl_types") >= 3,
  permissions: (c) => n(c, "permission_names") >= 4,
  media_devices: (c) =>
    n(c, "enumerate_devices") >= 1 && n(c, "get_user_media") === 0,
  battery: (c) => n(c, "battery_calls") >= 1,
  speech_voices: (c) => n(c, "speech_voices_calls") >= 1 && n(c, "speak") === 0,
  media_queries: (c) => n(c, "media_features") >= 8,
  client_rects: (c) => n(c, "rect_probes") >= 30,
};

const techniques = Object.keys(fingerprintRules) as FingerprintTechnique[];

/** Supporting signals count only when one script combines at least this many. */
export const supportingTechniquesRequired = 3;

/**
 * The techniques one script used for fingerprinting: any strong technique,
 * or several supporting ones together. A script that only reads a few
 * navigator properties is not reported.
 */
export function scriptTechniques(counts: ProbeCounts): FingerprintTechnique[] {
  const matched = techniques.filter((technique) =>
    fingerprintRules[technique](counts),
  );
  const strong = matched.some((t) => strongFingerprintTechniques.has(t));
  const supporting = matched.filter(
    (t) => !strongFingerprintTechniques.has(t),
  ).length;
  return strong || supporting >= supportingTechniquesRequired ? matched : [];
}

const isScriptUrl = (script: string) => {
  if (script.length > 300 || !/^https?:\/\/[^?#\s]+$/i.test(script))
    return false;
  try {
    return new URL(script).href === script;
  } catch {
    return false;
  }
};

type Detected = Map<
  FingerprintTechnique,
  { calls: number; scripts: Set<string>; unattributed: boolean }
>;

function detect(frames: readonly (ProbeFrame | null | undefined)[]): Detected {
  const found: Detected = new Map();
  for (const frame of frames)
    for (const row of Array.isArray(frame?.scripts) ? frame.scripts : []) {
      const script = typeof row?.script === "string" ? row.script : "";
      const counts =
        row?.counts && typeof row.counts === "object" ? row.counts : {};
      for (const technique of scriptTechniques(counts)) {
        const entry = found.get(technique) ?? {
          calls: 0,
          scripts: new Set<string>(),
          unattributed: false,
        };
        entry.calls = Math.min(
          entry.calls + n(counts, `${technique}_calls` as keyof ProbeCounts),
          1e9,
        );
        if (isScriptUrl(script)) entry.scripts.add(script);
        else entry.unattributed = true;
        found.set(technique, entry);
      }
    }
  return found;
}

/** Known device-intelligence and bot-detection services by registrable domain. */
export const fingerprintVendorDomains: Readonly<
  Record<string, FingerprintVendor>
> = {
  "fpjs.io": "fingerprintjs",
  "fpcdn.io": "fingerprintjs",
  "fpjscdn.net": "fingerprintjs",
  "openfpcdn.io": "fingerprintjs",
  "fingerprintjs.com": "fingerprintjs",
  "fingerprint.com": "fingerprintjs",
  "online-metrix.net": "threatmetrix",
  "threatmetrix.com": "threatmetrix",
  "iesnare.com": "iovation",
  "iovation.com": "iovation",
  "perimeterx.net": "perimeterx",
  "perimeterx.com": "perimeterx",
  "px-cdn.net": "perimeterx",
  "px-cloud.net": "perimeterx",
  "pxchk.net": "perimeterx",
  "humansecurity.com": "perimeterx",
  "datadome.co": "datadome",
  "captcha-delivery.com": "datadome",
  "sift.com": "sift",
  "siftscience.com": "sift",
  "forter.com": "forter",
  "kount.net": "kount",
  "kount.com": "kount",
  "kaxsdc.com": "kount",
  "signifyd.com": "signifyd",
  "riskified.com": "riskified",
  "arkoselabs.com": "arkose_labs",
  "funcaptcha.com": "arkose_labs",
  "seon.io": "seon",
  "biocatch.com": "biocatch",
  "nudatasecurity.com": "nudata",
  "castle.io": "castle",
};

/**
 * The fingerprinting vendor a request goes to, if any. Akamai Bot Manager
 * runs first-party, so it is recognized by its sensor path instead.
 */
export function fingerprintVendorFor(
  url: string,
  siteDomain?: string | null,
): { vendor: FingerprintVendor; domain: string } | undefined {
  const target = parse(url, { allowPrivateDomains: true });
  const domain = target.domain;
  if (!domain || !/^https?:/i.test(url)) return;
  const vendor = fingerprintVendorDomains[domain];
  if (vendor && domain !== siteDomain) return { vendor, domain };
  let path = "";
  try {
    path = new URL(url).pathname;
  } catch {
    return;
  }
  if (/^\/akam\/\d+\//.test(path))
    return { vendor: "akamai_bot_manager", domain };
}

/**
 * Collects fingerprinting evidence for one visit: network requests as they
 * happen, and probe readings taken just before the consent click and at the
 * end of the visit.
 */
export function fingerprintCollector(homepage: URL) {
  const siteDomain = getDomain(homepage.hostname, {
    allowPrivateDomains: true,
  });
  const vendors = new Map<
    FingerprintVendor,
    { domain: string; firstSeen: Phase; requests: number }
  >();
  let before: readonly (ProbeFrame | null | undefined)[] | undefined;
  let end: readonly (ProbeFrame | null | undefined)[] = [];
  return {
    request(url: string, phase: Phase) {
      const hit = fingerprintVendorFor(url, siteDomain);
      if (!hit) return;
      const row = vendors.get(hit.vendor);
      if (row) row.requests++;
      else
        vendors.set(hit.vendor, {
          domain: hit.domain,
          firstSeen: phase,
          requests: 1,
        });
    },
    /** Probe readings just before the consent click. */
    beforeChoice(frames: readonly (ProbeFrame | null | undefined)[]) {
      before = frames;
    },
    /** Probe readings at the end of the visit. */
    end(frames: readonly (ProbeFrame | null | undefined)[]) {
      end = frames;
    },
    result(): BrowserFingerprinting {
      return summarizeFingerprinting({
        before,
        end,
        vendors: [...vendors].map(([vendor, row]) => ({ vendor, ...row })),
      });
    },
  };
}

/** The evidence for one visit from its probe readings and vendor requests. */
export function summarizeFingerprinting({
  before,
  end,
  vendors = [],
}: {
  /** Readings before the consent click; absent for a visit without a choice. */
  before?: readonly (ProbeFrame | null | undefined)[];
  end: readonly (ProbeFrame | null | undefined)[];
  vendors?: BrowserFingerprinting["vendors"];
}): BrowserFingerprinting {
  const early = before ? detect(before) : undefined;
  const found = detect(end);
  // A technique flagged before the click but not at the end (e.g. a frame
  // that went away) still happened.
  for (const [technique, row] of early ?? [])
    if (!found.has(technique)) found.set(technique, row);
  return {
    instrumented:
      end.some((frame) => frame?.top === true) ||
      !!before?.some((frame) => frame?.top === true),
    techniques: techniques.flatMap((technique) => {
      const row = found.get(technique);
      if (!row) return [];
      return [
        {
          technique,
          firstSeen:
            !early || early.has(technique)
              ? ("before_choice" as const)
              : ("after_choice" as const),
          calls: row.calls,
          scripts: [...row.scripts].sort().slice(0, 5),
          ...(row.unattributed && { unattributed: true }),
        },
      ];
    }),
    vendors: [...vendors]
      .sort((a, b) => a.vendor.localeCompare(b.vendor))
      .slice(0, 16),
  };
}
