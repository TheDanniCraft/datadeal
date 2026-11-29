import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, firefox, type Browser } from "playwright";
import {
  fingerprintProbeSource,
  readFingerprintProbeSource,
  summarizeFingerprinting,
  type ProbeFrame,
} from "./fingerprinting";

// A fingerprinting script in the style of common open-source libraries.
const fingerprinter = `
(async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 240; canvas.height = 60;
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f60"; ctx.fillRect(100, 1, 62, 20);
  ctx.fillStyle = "#069"; ctx.font = "11pt Arial"; ctx.fillText("Cwm fjordbank gly 😃", 2, 15);
  ctx.globalCompositeOperation = "multiply";
  ctx.beginPath(); ctx.arc(50, 50, 50, 0, Math.PI * 2); ctx.fill();
  canvas.toDataURL();

  const gl = document.createElement("canvas").getContext("webgl");
  window.__webgl = !!gl;
  if (gl) {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    if (info) { gl.getParameter(info.UNMASKED_VENDOR_WEBGL); gl.getParameter(info.UNMASKED_RENDERER_WEBGL); }
    else { gl.getParameter(0x9245); gl.getParameter(0x9246); }
    gl.getSupportedExtensions();
  }

  const audio = new OfflineAudioContext(1, 5000, 44100);
  const osc = audio.createOscillator(); osc.type = "triangle"; osc.frequency.value = 10000;
  const comp = audio.createDynamicsCompressor();
  osc.connect(comp); comp.connect(audio.destination); osc.start(0);
  await audio.startRendering();

  const fonts = ["Andale Mono","Arial Black","Bahnschrift","Calibri","Cambria","Candara","Comic Sans MS","Consolas","Constantia","Corbel","Courier New","Ebrima","Franklin Gothic","Gabriola","Gadugi","Georgia","Helvetica Neue","Impact","Lucida Console","Lucida Sans Unicode","Marlett","Segoe Print","Segoe Script","Segoe UI","Sylfaen","Tahoma","Trebuchet MS","Verdana","Webdings","Wingdings"];
  // Measured inside a throwaway iframe, as FingerprintJS does.
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.append(iframe);
  const doc = iframe.contentDocument;
  for (const font of fonts) {
    const span = doc.createElement("span");
    span.textContent = "mmmmmmmmmmlli"; span.style.fontSize = "72px";
    span.style.fontFamily = "'" + font + "', monospace";
    doc.body.append(span); span.offsetWidth; span.offsetHeight;
  }
  iframe.remove();

  const pc = new RTCPeerConnection({ iceServers: [] });
  pc.createDataChannel("");
  await pc.setLocalDescription(await pc.createOffer());
  pc.close();

  navigator.hardwareConcurrency; navigator.deviceMemory; navigator.plugins; navigator.mimeTypes;
  navigator.languages; navigator.platform; navigator.maxTouchPoints; navigator.vendor; navigator.doNotTrack;
  for (const name of ["geolocation", "notifications", "camera", "microphone", "midi"])
    await navigator.permissions.query({ name }).catch(() => {});
  window.__done = true;
})();
`;

// Ordinary page code that must not count as fingerprinting.
const ordinary = `
(() => {
  // A visible chart, exported for a download button.
  const chart = document.createElement("canvas");
  chart.width = 300; chart.height = 150; document.body.append(chart);
  const ctx = chart.getContext("2d");
  ctx.fillStyle = "#36c"; ctx.fillRect(10, 10, 40, 100); ctx.fillStyle = "#c63"; ctx.fillRect(60, 30, 40, 80);
  ctx.fillText("Sales", 10, 140);
  chart.toDataURL();
  // An emoji support check: plain text on a detached canvas.
  const emoji = document.createElement("canvas").getContext("2d");
  emoji.font = "600 32px Arial"; emoji.fillText("🏳️‍⚧️", 0, 0); emoji.canvas.toDataURL();
  // Responsive layout and analytics basics.
  for (const width of [480, 768, 1024, 1280]) matchMedia("(min-width: " + width + "px)");
  matchMedia("(prefers-color-scheme: dark)"); matchMedia("(prefers-reduced-motion: reduce)");
  screen.width; screen.height; devicePixelRatio; navigator.language; navigator.userAgent;
  Intl.DateTimeFormat().resolvedOptions().timeZone;
  for (let i = 0; i < 200; i++) chart.getBoundingClientRect();
  window.__ordinary = true;
})();
`;

const page = `<!doctype html><html><body><p>Shop</p>
<script src="https://shop.example/ordinary.js"></script>
<script src="https://cdn.fp.example/agent.js?v=3"></script></body></html>`;

async function measure(browser: Browser) {
  const context = await browser.newContext();
  try {
    await context.addInitScript({ content: fingerprintProbeSource });
    await context.route("https://**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/ordinary.js")
        return route.fulfill({
          contentType: "text/javascript",
          body: ordinary,
        });
      if (url.pathname === "/agent.js")
        return route.fulfill({
          contentType: "text/javascript",
          body: fingerprinter,
        });
      return route.fulfill({ contentType: "text/html", body: page });
    });
    const tab = await context.newPage();
    await tab.goto("https://shop.example/");
    await tab.waitForFunction("window.__done && window.__ordinary", null, {
      timeout: 10000,
    });
    const native = await tab.evaluate(
      "HTMLCanvasElement.prototype.toDataURL.toString()",
    );
    const webgl = (await tab.evaluate("window.__webgl")) as boolean;
    const frames = (await Promise.all(
      tab.frames().map((frame) => frame.evaluate(readFingerprintProbeSource)),
    )) as (ProbeFrame | null)[];
    return { native, webgl, frames };
  } finally {
    await context.close();
  }
}

for (const [name, type] of [
  ["Chromium", chromium],
  ["Firefox", firefox],
] as const) {
  describe(`fingerprinting probe in ${name}`, () => {
    let browser: Browser;
    beforeAll(async () => {
      browser = await type.launch();
    });
    afterAll(async () => {
      await browser?.close();
    });

    it("detects a fingerprinting script and leaves ordinary code alone", async () => {
      const { native, webgl, frames } = await measure(browser);
      expect(native).toContain("[native code]");
      const result = summarizeFingerprinting({ end: frames });
      expect(result.instrumented).toBe(true);
      const found = Object.fromEntries(
        result.techniques.map((row) => [row.technique, row]),
      );
      for (const technique of [
        "canvas",
        "audio",
        "fonts",
        "webrtc",
        ...(webgl ? ["webgl"] : []),
      ])
        expect(found[technique]?.scripts, technique).toEqual([
          "https://cdn.fp.example/agent.js",
        ]);
      for (const row of result.techniques)
        expect(row.scripts, row.technique).not.toContain(
          "https://shop.example/ordinary.js",
        );
      const ordinary = frames[0]?.scripts.find(
        (row) => row.script === "https://shop.example/ordinary.js",
      );
      // The ordinary script was measured, just not flagged.
      expect(ordinary?.counts.canvas_readback).toBe(2);
      expect(ordinary?.counts.canvas_hidden_readback).toBeUndefined();
    }, 60000);
  });
}
