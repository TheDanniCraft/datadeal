/**
 * The in-page fingerprinting probe. It runs before any page script (the
 * worker's Playwright `addInitScript`, the extension's document_start
 * main-world content script), wraps the browser APIs fingerprinting scripts
 * use, and counts calls per calling script. It never changes what an API
 * returns, and keeps only counts and distinct-value tallies, never values.
 *
 * Everything lives inside one function with no imports, so Playwright can
 * serialize it and the extension can bundle it as a standalone script.
 */

/** Counters the probe keeps per calling script. Distinct tallies end in a plural noun. */
export type ProbeCounter =
  | "canvas_calls"
  | "canvas_readback"
  | "canvas_hidden_readback"
  | "webgl_calls"
  | "webgl_unmasked"
  | "webgl_params"
  | "webgl_extensions"
  | "webgl_precision"
  | "webgl_readback"
  | "audio_calls"
  | "audio_fingerprint"
  | "fonts_calls"
  | "font_families"
  | "webrtc_calls"
  | "rtc_offer"
  | "rtc_local"
  | "rtc_remote"
  | "rtc_media"
  | "navigator_calls"
  | "navigator_props"
  | "high_entropy_hints"
  | "screen_calls"
  | "screen_props"
  | "intl_calls"
  | "intl_types"
  | "permissions_calls"
  | "permission_names"
  | "media_devices_calls"
  | "enumerate_devices"
  | "get_user_media"
  | "battery_calls"
  | "speech_voices_calls"
  | "speak"
  | "media_queries_calls"
  | "media_features"
  | "client_rects_calls"
  | "rect_probes";

export type ProbeCounts = Partial<Record<ProbeCounter, number>>;

/** What the probe reports for one frame. */
export type ProbeFrame = {
  top: boolean;
  /** Origin and path of the frame's document. */
  frame: string;
  /** The call budget ran out, so later calls went uncounted. */
  exhausted: boolean;
  /** Per calling script ("" when no script URL was on the stack). */
  scripts: { script: string; counts: ProbeCounts }[];
};

export const fingerprintProbeKey = "datadeal.fingerprint-probe";

export function installFingerprintProbe() {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const g = globalThis as any;
  const key = Symbol.for("datadeal.fingerprint-probe");
  if (g[key]) return;
  // A same-origin child frame (often a short-lived about:blank iframe used
  // for font measurement) records into its parent's tallies, so they
  // survive the frame being removed before the probe is read.
  let shared:
    | {
        counts: Map<string, Record<string, number>>;
        distinct: Map<string, Set<string>>;
      }
    | undefined;
  try {
    if (window.parent !== window) shared = (window.parent as any)[key]?.shared;
  } catch {
    // A cross-origin parent keeps its own tallies.
  }
  const counts = shared?.counts ?? new Map<string, Record<string, number>>();
  const distinct = shared?.distinct ?? new Map<string, Set<string>>();
  let budget = 20000;
  let exhausted = false;

  // The calling script: the first http(s) URL on the stack. The probe's own
  // frames have no such URL (init script or extension file).
  const caller = (): string | undefined => {
    if (budget <= 0) {
      exhausted = true;
      return undefined;
    }
    budget--;
    const stack = String(new Error().stack || "");
    const match = /(https?:\/\/[^\s()@]+?):\d+:\d+/.exec(stack);
    return match ? match[1]!.split(/[?#]/)[0]!.slice(0, 300) : "";
  };
  const bump = (script: string, counter: string, by = 1) => {
    let row = counts.get(script);
    if (!row) {
      if (counts.size >= 300) return;
      row = {};
      counts.set(script, row);
    }
    row[counter] = (row[counter] || 0) + by;
  };
  const note = (script: string, counter: string, value: string) => {
    const id = script + "\n" + counter;
    let values = distinct.get(id);
    if (!values) {
      if (distinct.size >= 3000) return;
      values = new Set();
      distinct.set(id, values);
    }
    if (values.size < 1000) values.add(value.slice(0, 120));
  };
  /** Counts a call of `technique` and returns the calling script. */
  const call = (technique: string) => {
    const script = caller();
    if (script !== undefined) bump(script, technique + "_calls");
    return script;
  };

  // Wrapped functions report their native source, as they do unwrapped.
  const originals = new WeakMap<object, any>();
  const nativeToString = Function.prototype.toString;
  const toStringHolder = {
    toString(this: any) {
      return nativeToString.call(originals.get(this) || this);
    },
  };
  originals.set(toStringHolder.toString, nativeToString);
  try {
    Object.defineProperty(Function.prototype, "toString", {
      value: toStringHolder.toString,
      writable: true,
      configurable: true,
      enumerable: false,
    });
  } catch {
    // Leave toString alone where it cannot be redefined.
  }
  const disguise = (fake: any, real: any) => {
    originals.set(fake, real);
    try {
      Object.defineProperty(fake, "name", { value: real.name });
      Object.defineProperty(fake, "length", { value: real.length });
    } catch {
      // Name and length are cosmetic.
    }
    return fake;
  };
  const safely = (hook: () => void) => {
    try {
      hook();
    } catch {
      // Counting never breaks the page.
    }
  };

  const wrapMethod = (
    target: any,
    name: string,
    hook: (self: any, args: any[]) => void,
  ) => {
    const descriptor = target && Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor || typeof descriptor.value !== "function") return;
    const real = descriptor.value;
    const holder = {
      method(this: any, ...args: any[]) {
        safely(() => hook(this, args));
        return real.apply(this, args);
      },
    };
    Object.defineProperty(target, name, {
      ...descriptor,
      value: disguise(holder.method, real),
    });
  };
  const wrapGetter = (target: any, name: string, hook: (self: any) => void) => {
    const descriptor = target && Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor || typeof descriptor.get !== "function") return;
    const real = descriptor.get;
    const holder = {
      get(this: any) {
        safely(() => hook(this));
        return real.call(this);
      },
    };
    Object.defineProperty(target, name, {
      ...descriptor,
      get: disguise(holder.get, real),
    });
  };
  const wrapSetter = (target: any, name: string, hook: (self: any) => void) => {
    const descriptor = target && Object.getOwnPropertyDescriptor(target, name);
    if (!descriptor || typeof descriptor.set !== "function") return;
    const real = descriptor.set;
    const holder = {
      set(this: any, value: unknown) {
        safely(() => hook(this));
        return real.call(this, value);
      },
    };
    Object.defineProperty(target, name, {
      ...descriptor,
      set: disguise(holder.set, real),
    });
  };
  /** Own property on window in Chromium, prototype elsewhere. */
  const windowTarget = (name: string) =>
    Object.getOwnPropertyDescriptor(window, name)
      ? window
      : Object.getOwnPropertyDescriptor(Window.prototype, name)
        ? Window.prototype
        : undefined;
  const family = (font: unknown) =>
    String(font || "")
      .replace(
        /^.*?\d+(?:\.\d+)?(?:px|pt|em|rem|%|vw|vh)(?:\s*\/\s*\S+)?\s+/i,
        "",
      )
      .trim()
      .toLowerCase();

  // Canvas: a readback of a hidden canvas that had text drawn together with
  // shapes, colours or effects. Charts draw on visible canvases; emoji
  // support checks draw plain text only.
  const realGetClientRects = Element.prototype.getClientRects;
  const canvases = new WeakMap<
    object,
    {
      kind: string;
      text: boolean;
      shapes: number;
      colors: Set<string>;
      effects: boolean;
    }
  >();
  const canvasState = (canvas: any) => {
    let state = canvases.get(canvas);
    if (!state) {
      state = {
        kind: "",
        text: false,
        shapes: 0,
        colors: new Set(),
        effects: false,
      };
      canvases.set(canvas, state);
    }
    return state;
  };
  const hidden = (canvas: any) => {
    if (
      typeof OffscreenCanvas !== "undefined" &&
      canvas instanceof OffscreenCanvas
    )
      return true;
    return !canvas.isConnected || realGetClientRects.call(canvas).length === 0;
  };
  const readback = (canvas: any) => {
    const script = call("canvas");
    if (script === undefined || !canvas) return;
    bump(script, "canvas_readback");
    const state = canvasState(canvas);
    if (state.kind.startsWith("webgl") || state.kind === "experimental-webgl") {
      if (hidden(canvas)) bump(script, "webgl_readback");
      return;
    }
    if (
      hidden(canvas) &&
      state.text &&
      (state.shapes > 0 || state.colors.size >= 2 || state.effects)
    )
      bump(script, "canvas_hidden_readback");
  };
  for (const owner of [
    g.HTMLCanvasElement?.prototype,
    g.OffscreenCanvas?.prototype,
  ]) {
    wrapMethod(owner, "getContext", (self, [kind]) => {
      canvasState(self).kind = String(kind).toLowerCase();
    });
    wrapMethod(owner, "toDataURL", (self) => readback(self));
    wrapMethod(owner, "toBlob", (self) => readback(self));
    wrapMethod(owner, "convertToBlob", (self) => readback(self));
  }
  for (const context of [
    g.CanvasRenderingContext2D?.prototype,
    g.OffscreenCanvasRenderingContext2D?.prototype,
  ]) {
    for (const name of ["fillText", "strokeText"])
      wrapMethod(context, name, (self) => {
        const state = canvasState(self.canvas);
        state.text = true;
        state.colors.add(String(self.fillStyle));
      });
    for (const name of [
      "fillRect",
      "arc",
      "ellipse",
      "rect",
      "bezierCurveTo",
      "quadraticCurveTo",
    ])
      wrapMethod(context, name, (self) => {
        const state = canvasState(self.canvas);
        state.shapes++;
        state.colors.add(String(self.fillStyle));
      });
    for (const name of ["createLinearGradient", "createRadialGradient"])
      wrapMethod(context, name, (self) => {
        canvasState(self.canvas).effects = true;
      });
    for (const name of ["globalCompositeOperation", "shadowBlur"])
      wrapSetter(context, name, (self) => {
        canvasState(self.canvas).effects = true;
      });
    wrapMethod(context, "getImageData", (self) => readback(self.canvas));
    wrapMethod(context, "measureText", (self) => {
      const script = call("fonts");
      if (script !== undefined)
        note(script, "font_families", family(self.font));
    });
  }

  // WebGL: the unmasked GPU vendor/renderer, the extension list, shader
  // precision and parameter sweeps.
  for (const context of [
    g.WebGLRenderingContext?.prototype,
    g.WebGL2RenderingContext?.prototype,
  ]) {
    wrapMethod(context, "getParameter", (_self, [parameter]) => {
      const script = call("webgl");
      if (script === undefined) return;
      note(script, "webgl_params", String(parameter));
      if (parameter === 0x9245 || parameter === 0x9246)
        bump(script, "webgl_unmasked");
    });
    wrapMethod(context, "getSupportedExtensions", () => {
      const script = call("webgl");
      if (script !== undefined) bump(script, "webgl_extensions");
    });
    wrapMethod(context, "getShaderPrecisionFormat", () => {
      const script = call("webgl");
      if (script !== undefined) bump(script, "webgl_precision");
    });
    wrapMethod(context, "readPixels", (self) => {
      const script = call("webgl");
      if (script !== undefined && self.canvas && hidden(self.canvas))
        bump(script, "webgl_readback");
    });
  }

  // Audio: rendering an oscillator offline, or reading an analyser fed by an
  // oscillator through a compressor.
  const oscillators = new WeakSet<object>();
  const compressors = new WeakSet<object>();
  const sampled = new WeakSet<object>();
  const audioContext =
    g.BaseAudioContext?.prototype ?? g.AudioContext?.prototype;
  wrapMethod(audioContext, "createOscillator", (self) => {
    oscillators.add(self);
    call("audio");
  });
  wrapMethod(audioContext, "createDynamicsCompressor", (self) => {
    compressors.add(self);
  });
  wrapMethod(g.OfflineAudioContext?.prototype, "startRendering", (self) => {
    const script = call("audio");
    if (script !== undefined && oscillators.has(self))
      bump(script, "audio_fingerprint");
  });
  for (const name of [
    "getFloatFrequencyData",
    "getByteFrequencyData",
    "getFloatTimeDomainData",
  ])
    wrapMethod(g.AnalyserNode?.prototype, name, (self) => {
      const context = self.context;
      if (
        !context ||
        sampled.has(context) ||
        !oscillators.has(context) ||
        !compressors.has(context)
      )
        return;
      sampled.add(context);
      const script = call("audio");
      if (script !== undefined) bump(script, "audio_fingerprint");
    });

  // Fonts: document.fonts.check, and size reads of elements given an
  // inline font-family (the classic fallback-width comparison).
  wrapMethod(g.FontFaceSet?.prototype, "check", (_self, [font]) => {
    const script = call("fonts");
    if (script !== undefined) note(script, "font_families", family(font));
  });
  const inlineFont = (element: any) => {
    const font = element?.style?.fontFamily;
    if (!font) return;
    const script = call("fonts");
    if (script !== undefined)
      note(script, "font_families", String(font).trim().toLowerCase());
  };
  for (const name of ["offsetWidth", "offsetHeight"])
    wrapGetter(g.HTMLElement?.prototype, name, inlineFont);

  // Element geometry: rect reads on Ranges or on elements with an inline
  // rotate/skew/scale/matrix transform, as sub-pixel rendering probes do.
  const rectProbe = (self: any) => {
    const range = typeof Range !== "undefined" && self instanceof Range;
    if (!range) {
      inlineFont(self);
      if (!/(?:rotate|skew|matrix|scale)/i.test(self?.style?.transform || ""))
        return;
    }
    const script = call("client_rects");
    if (script !== undefined) bump(script, "rect_probes");
  };
  for (const target of [g.Element?.prototype, g.Range?.prototype])
    for (const name of ["getClientRects", "getBoundingClientRect"])
      wrapMethod(target, name, rectProbe);

  // Navigator properties that ordinary scripts rarely need.
  for (const name of [
    "hardwareConcurrency",
    "deviceMemory",
    "plugins",
    "mimeTypes",
    "languages",
    "platform",
    "maxTouchPoints",
    "vendor",
    "doNotTrack",
    "pdfViewerEnabled",
    "oscpu",
    "productSub",
    "vendorSub",
    "connection",
  ])
    wrapGetter(g.Navigator?.prototype, name, () => {
      const script = call("navigator");
      if (script !== undefined) note(script, "navigator_props", name);
    });
  wrapMethod(
    g.NavigatorUAData?.prototype,
    "getHighEntropyValues",
    (_self, [hints]) => {
      const script = call("navigator");
      if (script === undefined) return;
      note(script, "navigator_props", "getHighEntropyValues");
      if (Array.isArray(hints))
        for (const hint of hints)
          note(script, "high_entropy_hints", String(hint));
    },
  );
  wrapMethod(g.Navigator?.prototype, "getBattery", () => {
    call("battery");
  });

  // Screen and pixel ratio.
  for (const name of [
    "width",
    "height",
    "availWidth",
    "availHeight",
    "availLeft",
    "availTop",
    "colorDepth",
    "pixelDepth",
    "orientation",
    "isExtended",
  ])
    wrapGetter(g.Screen?.prototype, name, () => {
      const script = call("screen");
      if (script !== undefined) note(script, "screen_props", name);
    });
  wrapGetter(windowTarget("devicePixelRatio"), "devicePixelRatio", () => {
    const script = call("screen");
    if (script !== undefined) note(script, "screen_props", "devicePixelRatio");
  });

  // Intl: resolvedOptions across several formatter types.
  for (const type of [
    "DateTimeFormat",
    "NumberFormat",
    "Collator",
    "PluralRules",
    "RelativeTimeFormat",
    "ListFormat",
    "Segmenter",
    "DisplayNames",
  ])
    wrapMethod(g.Intl?.[type]?.prototype, "resolvedOptions", () => {
      const script = call("intl");
      if (script !== undefined) note(script, "intl_types", type);
    });

  // Permission sweeps.
  wrapMethod(g.Permissions?.prototype, "query", (_self, [descriptor]) => {
    const script = call("permissions");
    if (script !== undefined)
      note(script, "permission_names", String(descriptor?.name));
  });

  // Media devices.
  wrapMethod(g.MediaDevices?.prototype, "enumerateDevices", () => {
    const script = call("media_devices");
    if (script !== undefined) bump(script, "enumerate_devices");
  });
  wrapMethod(g.MediaDevices?.prototype, "getUserMedia", () => {
    const script = call("media_devices");
    if (script !== undefined) bump(script, "get_user_media");
  });

  // WebRTC: an offer set locally with no media and no remote peer is the
  // pattern that gathers local ICE candidates.
  const peer = g.RTCPeerConnection?.prototype;
  for (const [name, counter] of [
    ["createOffer", "rtc_offer"],
    ["setLocalDescription", "rtc_local"],
    ["setRemoteDescription", "rtc_remote"],
    ["addTrack", "rtc_media"],
    ["addStream", "rtc_media"],
  ] as const)
    wrapMethod(peer, name, () => {
      const script = call("webrtc");
      if (script !== undefined) bump(script, counter);
    });

  // Speech voices.
  wrapMethod(g.SpeechSynthesis?.prototype, "getVoices", () => {
    call("speech_voices");
  });
  wrapMethod(g.SpeechSynthesis?.prototype, "speak", () => {
    const script = caller();
    if (script !== undefined) bump(script, "speak");
  });

  // Media-query sweeps over device features (layout widths excluded).
  const matchTarget = windowTarget("matchMedia");
  wrapMethod(matchTarget, "matchMedia", (_self, [query]) => {
    const features = Array.from(
      String(query).matchAll(/\(\s*(?:min-|max-)?([a-z-]+)\s*[:)]/gi),
      (match) => match[1]!.toLowerCase(),
    ).filter(
      (feature) =>
        !["width", "height", "aspect-ratio", "orientation"].includes(feature),
    );
    if (!features.length) return;
    const script = call("media_queries");
    if (script !== undefined)
      for (const feature of features) note(script, "media_features", feature);
  });

  const read = () => {
    // Reported once, by the frame that owns the tallies.
    if (shared)
      return {
        top: false,
        frame: (location.origin + location.pathname).slice(0, 300),
        exhausted,
        scripts: [],
      };
    const rows = new Map<string, Record<string, number>>();
    for (const [script, row] of counts) rows.set(script, { ...row });
    for (const [id, values] of distinct) {
      const split = id.lastIndexOf("\n");
      const script = id.slice(0, split);
      const row = rows.get(script) ?? {};
      row[id.slice(split + 1)] = values.size;
      rows.set(script, row);
    }
    return {
      top: window === window.top,
      frame: (location.origin + location.pathname).slice(0, 300),
      exhausted,
      scripts: Array.from(rows, ([script, row]) => ({ script, counts: row })),
    };
  };
  Object.defineProperty(g, key, {
    value: { read, shared: shared ?? { counts, distinct } },
    enumerable: false,
  });
}

/** The probe as init-script source (esbuild/tsx may add `__name` calls). */
export const fingerprintProbeSource = `(() => { const __name = (f) => f; (${installFingerprintProbe.toString()})(); })();`;

/** An expression that reads the probe in one frame (null without one). */
export const readFingerprintProbeSource = `(() => { const probe = globalThis[Symbol.for("datadeal.fingerprint-probe")]; return probe ? probe.read() : null; })()`;

/** The same read as a function, for `scripting.executeScript`. */
export function readFingerprintProbe(): ProbeFrame | null {
  const probe = (globalThis as Record<symbol, { read(): ProbeFrame }>)[
    Symbol.for("datadeal.fingerprint-probe")
  ];
  return probe ? probe.read() : null;
}
