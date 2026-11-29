import { browser } from "wxt/browser";
import { getDomain } from "tldts";
import { fingerprintCollector } from "@datadeal/collector/fingerprinting";
import {
  readFingerprintProbe,
  type ProbeFrame,
} from "@datadeal/collector/fingerprint-probe";

const prefix = "datadeal-fingerprint-";
const script = "/fingerprint-probe.js";

/** Removes probe registrations a stopped scan left behind. */
async function clearProbes() {
  const registered = await browser.scripting
    .getRegisteredContentScripts()
    .catch(() => []);
  const ids = registered
    .map(({ id }) => id)
    .filter((id) => id.startsWith(prefix));
  if (ids.length)
    await browser.scripting.unregisterContentScripts({ ids }).catch(() => {});
}

async function read(tabId: number, timeout: number) {
  const frames = await Promise.race([
    browser.scripting
      .executeScript({
        target: { tabId, allFrames: true },
        world: "MAIN",
        func: readFingerprintProbe,
      })
      .catch(() => []),
    new Promise<[]>((resolve) => setTimeout(() => resolve([]), timeout)),
  ]);
  return frames.map((frame) => (frame.result ?? null) as ProbeFrame | null);
}

/**
 * Fingerprinting measurement for one scan visit, in the same shape the
 * worker records. The probe is registered at document_start in the page's
 * own world for the site's hosts only, and unregistered when the visit ends.
 * Frames on other sites are not instrumented here (the worker's browser
 * does instrument them).
 */
export async function startFingerprintProbe(homepage: URL, timeout = 3000) {
  const collector = fingerprintCollector(homepage);
  const domain = getDomain(homepage.hostname, { allowPrivateDomains: true });
  const id = prefix + Date.now().toString(36);
  let registered = false;
  await clearProbes();
  const register = (matchOriginAsFallback: boolean) =>
    browser.scripting
      .registerContentScripts([
        {
          id,
          js: [script],
          matches: [`*://${domain}/*`, `*://*.${domain}/*`],
          runAt: "document_start",
          world: "MAIN",
          allFrames: true,
          // about:blank frames the page creates, e.g. for font measurement.
          ...(matchOriginAsFallback && { matchOriginAsFallback }),
          persistAcrossSessions: false,
        },
      ])
      .then(() => true)
      .catch(() => false);
  if (domain) registered = (await register(true)) || (await register(false));
  return {
    request: collector.request,
    /** Reads the probe just before the consent click. */
    async beforeChoice(tabId: number) {
      if (registered) collector.beforeChoice(await read(tabId, timeout));
    },
    /** Reads the probe at the end of the visit. */
    async end(tabId: number) {
      if (registered) collector.end(await read(tabId, timeout));
    },
    result: collector.result,
    async stop() {
      if (registered)
        await browser.scripting
          .unregisterContentScripts({ ids: [id] })
          .catch(() => {});
    },
  };
}
