import type { BrowserContext, Page } from "playwright";
import { setTimeout as delay } from "node:timers/promises";
import {
  fingerprintProbeSource,
  readFingerprintProbeSource,
  type ProbeFrame,
} from "@datadeal/collector/fingerprinting";

/** Installs the fingerprinting probe before any page script in every frame. */
export async function probeFingerprinting(context: BrowserContext) {
  await context.addInitScript({ content: fingerprintProbeSource });
}

/** Reads the probe in each frame of the page (null where it did not run). */
export async function readFingerprinting(
  page: Page,
): Promise<(ProbeFrame | null)[]> {
  return Promise.all(
    page
      .frames()
      .slice(0, 40)
      .map((frame) =>
        Promise.race([
          frame.evaluate(
            readFingerprintProbeSource,
          ) as Promise<ProbeFrame | null>,
          delay(1500).then(() => null),
        ]).catch(() => null),
      ),
  );
}
