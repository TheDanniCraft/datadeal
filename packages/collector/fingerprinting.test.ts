import { describe, expect, it } from "vitest";
import { browserFingerprinting } from "@datadeal/contracts/fingerprinting";
import {
  fingerprintCollector,
  fingerprintVendorFor,
  scriptTechniques,
  summarizeFingerprinting,
  type ProbeFrame,
} from "./fingerprinting";

const frame = (scripts: ProbeFrame["scripts"], top = true): ProbeFrame => ({
  top,
  frame: "https://shop.example/",
  exhausted: false,
  scripts,
});

describe("fingerprinting thresholds", () => {
  it("flags a hidden canvas readback but not ordinary canvas use", () => {
    expect(scriptTechniques({ canvas_hidden_readback: 1 })).toEqual(["canvas"]);
    // A chart drawn and exported from a visible canvas.
    expect(scriptTechniques({ canvas_readback: 3, canvas_calls: 3 })).toEqual(
      [],
    );
  });

  it("needs the unmasked renderer plus another WebGL probe", () => {
    expect(scriptTechniques({ webgl_unmasked: 2 })).toEqual([]);
    expect(scriptTechniques({ webgl_params: 30 })).toEqual([]);
    expect(
      scriptTechniques({ webgl_unmasked: 2, webgl_extensions: 1 }),
    ).toEqual(["webgl"]);
    expect(scriptTechniques({ webgl_unmasked: 1, webgl_params: 5 })).toEqual([
      "webgl",
    ]);
  });

  it("counts font enumeration only for many families", () => {
    expect(scriptTechniques({ font_families: 6 })).toEqual([]);
    expect(scriptTechniques({ font_families: 19 })).toEqual([]);
    expect(scriptTechniques({ font_families: 20 })).toEqual(["fonts"]);
  });

  it("recognizes oscillator audio and WebRTC address discovery", () => {
    expect(scriptTechniques({ audio_fingerprint: 1 })).toEqual(["audio"]);
    expect(scriptTechniques({ rtc_offer: 1, rtc_local: 1 })).toEqual([
      "webrtc",
    ]);
    // A real call: media and a remote peer.
    expect(
      scriptTechniques({
        rtc_offer: 1,
        rtc_local: 1,
        rtc_remote: 1,
        rtc_media: 2,
      }),
    ).toEqual([]);
  });

  it("reports supporting signals only when one script combines several", () => {
    // An analytics tag reading the screen and some navigator properties.
    expect(scriptTechniques({ navigator_props: 7, screen_props: 6 })).toEqual(
      [],
    );
    expect(
      scriptTechniques({
        navigator_props: 9,
        screen_props: 7,
        permission_names: 6,
      }),
    ).toEqual(["navigator", "screen", "permissions"]);
    // With a strong technique, supporting signals of the same script are listed.
    expect(
      scriptTechniques({ canvas_hidden_readback: 1, navigator_props: 8 }),
    ).toEqual(["canvas", "navigator"]);
  });

  it("ignores a responsive layout's media queries", () => {
    expect(
      scriptTechniques({
        media_features: 3,
        media_queries_calls: 40,
        battery_calls: 1,
        intl_types: 1,
      }),
    ).toEqual([]);
  });
});

describe("visit summary", () => {
  it("attributes techniques to scripts and dates them against the choice", () => {
    const fp = "https://cdn.vendor.example/fp.js";
    const late = "https://shop.example/late.js";
    const result = summarizeFingerprinting({
      before: [
        frame([
          {
            script: fp,
            counts: { canvas_hidden_readback: 1, canvas_calls: 2 },
          },
        ]),
      ],
      end: [
        frame([
          {
            script: fp,
            counts: { canvas_hidden_readback: 2, canvas_calls: 4 },
          },
          {
            script: late,
            counts: { audio_fingerprint: 1, audio_calls: 3 },
          },
          { script: "", counts: { font_families: 40, fonts_calls: 80 } },
        ]),
      ],
    });
    expect(result).toEqual({
      instrumented: true,
      techniques: [
        {
          technique: "canvas",
          firstSeen: "before_choice",
          calls: 4,
          scripts: [fp],
        },
        {
          technique: "audio",
          firstSeen: "after_choice",
          calls: 3,
          scripts: [late],
        },
        {
          technique: "fonts",
          firstSeen: "after_choice",
          calls: 80,
          scripts: [],
          unattributed: true,
        },
      ],
      vendors: [],
    });
    expect(browserFingerprinting.parse(result)).toEqual(result);
  });

  it("does not add up separate scripts' ordinary calls", () => {
    const result = summarizeFingerprinting({
      end: [
        frame(
          Array.from({ length: 6 }, (_, i) => ({
            script: `https://shop.example/${i}.js`,
            counts: { font_families: 5, navigator_props: 3, screen_props: 3 },
          })),
        ),
      ],
    });
    expect(result.techniques).toEqual([]);
  });

  it("reports an uninstrumented visit", () => {
    expect(summarizeFingerprinting({ end: [null] }).instrumented).toBe(false);
  });
});

describe("fingerprinting vendors", () => {
  it("recognizes vendor domains and Akamai's first-party sensor", () => {
    expect(fingerprintVendorFor("https://fpnpmcdn.net/v3/x")).toBeUndefined();
    expect(fingerprintVendorFor("https://api.fpjs.io/?ci=js")).toEqual({
      vendor: "fingerprintjs",
      domain: "fpjs.io",
    });
    expect(
      fingerprintVendorFor("https://h.online-metrix.net/fp/tags.js?org_id=1"),
    ).toEqual({ vendor: "threatmetrix", domain: "online-metrix.net" });
    expect(
      fingerprintVendorFor("https://www.bank.example/akam/13/pixel_1a2b"),
    ).toEqual({ vendor: "akamai_bot_manager", domain: "bank.example" });
    expect(
      fingerprintVendorFor("https://www.bank.example/akamai-logo.png"),
    ).toBeUndefined();
  });

  it("does not flag a vendor's own site", () => {
    expect(
      fingerprintVendorFor("https://cdn.forter.com/x.js", "forter.com"),
    ).toBeUndefined();
  });

  it("collects vendor requests with the phase they first appeared in", () => {
    const collector = fingerprintCollector(new URL("https://shop.example/"));
    collector.request("https://shop.example/app.js", "before_choice");
    collector.request("https://js.datadome.co/tags.js", "after_choice");
    collector.request("https://api-js.datadome.co/js/", "after_choice");
    collector.end([frame([])]);
    expect(collector.result()).toEqual({
      instrumented: true,
      techniques: [],
      vendors: [
        {
          vendor: "datadome",
          domain: "datadome.co",
          firstSeen: "after_choice",
          requests: 2,
        },
      ],
    });
  });
});
