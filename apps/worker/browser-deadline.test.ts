import { describe, expect, it, vi } from "vitest";
import type { Browser } from "playwright";
import {
  BrowserStageTimeout,
  browserStageDeadlineMs,
  withBrowserDeadline,
} from "./consent-observation";

function fakeBrowser() {
  const close = vi.fn(async () => undefined);
  return { browser: { close } as unknown as Browser, close };
}

describe("browser stage deadline", () => {
  it("grows with the content pages and is capped", () => {
    expect(browserStageDeadlineMs(0)).toBe(3 * 60_000);
    expect(browserStageDeadlineMs(8)).toBe(3 * 60_000 + 8 * 75_000);
    expect(browserStageDeadlineMs(100)).toBe(15 * 60_000);
  });

  it("closes the browser and stops a hung stage at the deadline", async () => {
    const { browser, close } = fakeBrowser();
    let signal: AbortSignal | undefined;
    const stage = withBrowserDeadline(
      async () => browser,
      20,
      new AbortController().signal,
      (_browser, stop) => {
        signal = stop;
        return new Promise(() => undefined);
      },
    );
    await expect(stage).rejects.toBeInstanceOf(BrowserStageTimeout);
    expect(signal?.aborted).toBe(true);
    expect(close).toHaveBeenCalledOnce();
  });

  it("is abandoned at once when the lease is lost", async () => {
    const { browser, close } = fakeBrowser();
    const lease = new AbortController();
    const stage = withBrowserDeadline(
      async () => browser,
      60_000,
      lease.signal,
      () => new Promise(() => undefined),
    );
    lease.abort(new Error("Scan lease lost"));
    await expect(stage).rejects.toThrow("Scan lease lost");
    expect(close).toHaveBeenCalledOnce();
  });

  it("returns the stage's result and still closes the browser", async () => {
    const { browser, close } = fakeBrowser();
    await expect(
      withBrowserDeadline(
        async () => browser,
        60_000,
        new AbortController().signal,
        async () => "measured",
      ),
    ).resolves.toBe("measured");
    expect(close).toHaveBeenCalledOnce();
  });
});
