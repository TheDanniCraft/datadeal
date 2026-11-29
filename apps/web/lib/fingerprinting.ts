import {
  browserFingerprinting,
  fingerprintingObserved,
  type BrowserFingerprinting,
  type FingerprintTechnique,
  type ScanReport,
} from "@datadeal/contracts";

export type FingerprintingVisit = BrowserFingerprinting & {
  evidenceId: string;
  scenario: "default" | "rejected" | "accepted";
};

const order = { default: 0, rejected: 1, accepted: 2 } as const;

/** The homepage visits of this scan whose fingerprinting was measured. */
export function fingerprintingVisits(
  evidence: ScanReport["evidence"] | undefined,
  scanId: string | undefined,
): FingerprintingVisit[] {
  return (evidence ?? [])
    .flatMap((source) => {
      if (
        source.scanId !== scanId ||
        source.observation?.type !== "browser_fingerprinting" ||
        !source.consentScenario
      )
        return [];
      const { type: _type, ...observation } = source.observation;
      const parsed = browserFingerprinting.safeParse(observation);
      return parsed.success && parsed.data.instrumented
        ? [
            {
              ...parsed.data,
              evidenceId: source.id,
              scenario: source.consentScenario,
            },
          ]
        : [];
    })
    .sort((a, b) => order[a.scenario] - order[b.scenario]);
}

/** The headline for the fingerprinting section, from the earliest visit that showed it. */
export function fingerprintingHeadline(visits: readonly FingerprintingVisit[]) {
  const observed = visits.filter(fingerprintingObserved);
  if (!observed.length) return;
  const beforeChoice = observed.some(
    (visit) =>
      visit.scenario === "default" ||
      visit.techniques.some((row) => row.firstSeen === "before_choice") ||
      visit.vendors.some((row) => row.firstSeen === "before_choice"),
  );
  const afterReject = observed.some(
    (visit) =>
      visit.scenario === "rejected" &&
      (visit.techniques.some((row) => row.firstSeen === "after_choice") ||
        visit.vendors.some((row) => row.firstSeen === "after_choice")),
  );
  return beforeChoice
    ? "Fingerprinting ran before you made a cookie choice"
    : afterReject
      ? "Fingerprinting ran even after you rejected optional cookies"
      : "Fingerprinting ran after you accepted cookies";
}

/** A script address as host and path. */
export const scriptName = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.host + (parsed.pathname === "/" ? "" : parsed.pathname);
  } catch {
    return url;
  }
};

const mdn = "https://developer.mozilla.org/en-US/docs/";

/** A general introduction to fingerprinting. */
export const fingerprintingSource = {
  label: "What is fingerprinting? (MDN)",
  href: mdn + "Glossary/Fingerprinting",
} as const;

/**
 * How each technique works, in plain words with an example, and a
 * reputable page to read more.
 */
export const fingerprintTechniqueGuide: Readonly<
  Record<
    FingerprintTechnique,
    { explanation: string; source: { label: string; href: string } }
  >
> = {
  canvas: {
    explanation:
      "The script draws text and shapes on a hidden canvas and reads back the pixels. Your graphics card, drivers and fonts round the edges slightly differently, so the same drawing gives a slightly different image on different computers. A short code computed from that image works like an ID.",
    source: {
      label: "Canvas fingerprinting (Wikipedia)",
      href: "https://en.wikipedia.org/wiki/Canvas_fingerprinting",
    },
  },
  webgl: {
    explanation:
      "The script asks the 3D graphics interface for the exact name of your graphics chip, for example “NVIDIA GeForce RTX 3060”, plus its supported features and limits. Together these vary a lot between devices.",
    source: {
      label: "WEBGL_debug_renderer_info (MDN)",
      href: mdn + "Web/API/WEBGL_debug_renderer_info",
    },
  },
  audio: {
    explanation:
      "The script generates a tone silently, without playing it, and measures the result. Each device's audio processing produces tiny differences in the numbers, so the result can tell devices apart. You hear nothing.",
    source: {
      label: "OfflineAudioContext (MDN)",
      href: mdn + "Web/API/OfflineAudioContext",
    },
  },
  fonts: {
    explanation:
      "The script checks for dozens of font names, for example by measuring how wide a word is in each font. Which fonts are installed depends on your system and the software you have added, so the list helps identify you.",
    source: {
      label: "FontFaceSet.check() (MDN)",
      href: mdn + "Web/API/FontFaceSet/check",
    },
  },
  webrtc: {
    explanation:
      "The script prepares a video-call connection that it never uses. Setting one up reveals network details, such as your local network address, that it can collect without asking.",
    source: { label: "WebRTC API (MDN)", href: mdn + "Web/API/WebRTC_API" },
  },
  navigator: {
    explanation:
      "The script reads many details your browser reports about itself, such as its version, language, operating system, number of processor cores and memory. Each is common alone, but the combination is often rare.",
    source: {
      label: "User-Agent Client Hints (MDN)",
      href: mdn + "Web/API/User-Agent_Client_Hints_API",
    },
  },
  screen: {
    explanation:
      "The script reads your screen size, the space left beside the taskbar, the colour depth and the zoom factor. For example, a 2560 × 1440 screen at 125% zoom narrows down who you are.",
    source: { label: "Screen (MDN)", href: mdn + "Web/API/Screen" },
  },
  intl: {
    explanation:
      "The script asks how your browser formats dates, numbers and text. That reveals your time zone, region and language settings, for example Europe/Berlin with German number formats.",
    source: {
      label: "Intl resolvedOptions() (MDN)",
      href:
        mdn +
        "Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions",
    },
  },
  permissions: {
    explanation:
      "The script checks, one by one, which permissions you have granted or blocked, such as notifications, camera or location. Your pattern of answers is another distinguishing detail. It does not ask you anything.",
    source: {
      label: "Permissions.query() (MDN)",
      href: mdn + "Web/API/Permissions/query",
    },
  },
  media_devices: {
    explanation:
      "The script lists your cameras, microphones and speakers without turning them on. How many you have, and of which kinds, differs between devices.",
    source: {
      label: "enumerateDevices() (MDN)",
      href: mdn + "Web/API/MediaDevices/enumerateDevices",
    },
  },
  battery: {
    explanation:
      "The script reads your battery level and charging state. For a short time, a value such as 73% and charging can link visits that happen close together.",
    source: {
      label: "Battery Status API (MDN)",
      href: mdn + "Web/API/Battery_Status_API",
    },
  },
  speech_voices: {
    explanation:
      "The script lists the text-to-speech voices on your device without speaking. Which voices are installed depends on your system and language packs.",
    source: {
      label: "SpeechSynthesis.getVoices() (MDN)",
      href: mdn + "Web/API/SpeechSynthesis/getVoices",
    },
  },
  media_queries: {
    explanation:
      "The script tests many display settings, such as dark mode, reduced motion, high contrast or colour range. Each answer is a small clue, and together they add up.",
    source: {
      label: "Window.matchMedia() (MDN)",
      href: mdn + "Web/API/Window/matchMedia",
    },
  },
  client_rects: {
    explanation:
      "The script measures the exact size of rotated or scaled elements, down to fractions of a pixel. Small rounding differences between systems make the measurements distinctive.",
    source: {
      label: "Element.getClientRects() (MDN)",
      href: mdn + "Web/API/Element/getClientRects",
    },
  },
};
