import { browser } from "wxt/browser";
import {
  checkScanWindow,
  closeScanWindow,
  runBrowserScan,
  scanFailures,
  type Interference,
} from "./browser-scan";
import { hasWorkConsent } from "./work-consent";

declare const DATADEAL_REPORT_ORIGIN: string;

/**
 * Work mode in the background: the extension asks DataDeal's queue for a
 * site, measures it in its scan window and sends the result, again and again
 * until the person stops it. No DataDeal tab has to stay open; it resumes
 * after a browser restart.
 */
export type WorkStatus = {
  on: boolean;
  state:
    | "off"
    | "checking"
    | "asking"
    | "scanning"
    | "sending"
    | "waiting"
    | "offline"
    | "blocked";
  domain?: string;
  /** While blocked: what stops the scan window from seeing sites as they are. */
  blocker?: Interference;
  /** The last finished job and how it went. */
  last?: { domain: string; outcome: string };
  at: number;
};

const tokenKey = "datadeal-work-token";
const statusKey = "datadeal-work-status";
const alarm = "datadeal-work";
const idleMs = 60_000;
/** A clean check is trusted this long; a blocked visit asks again at once. */
const checkMs = 30 * 60_000;
let checkedAt = 0;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function token() {
  const { [tokenKey]: value } = await browser.storage.local.get(tokenKey);
  return typeof value === "string" ? value : undefined;
}

async function setStatus(status: Omit<WorkStatus, "at" | "last">) {
  const { [statusKey]: previous } = await browser.storage.local.get(statusKey);
  await browser.storage.local.set({
    [statusKey]: {
      ...status,
      last: (previous as WorkStatus | undefined)?.last,
      at: Date.now(),
    },
  });
}

export async function workStatus(): Promise<WorkStatus> {
  const { [statusKey]: status } = await browser.storage.local.get(statusKey);
  const on = Boolean(await token());
  return {
    ...((status as WorkStatus | undefined) ?? { state: "off", at: 0 }),
    on,
    ...(!on && { state: "off" as const }),
  };
}

function api(path: string, secret: string, init: RequestInit = {}) {
  return fetch(DATADEAL_REPORT_ORIGIN + path, {
    ...init,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: {
      ...init.headers,
      Authorization: "Bearer " + secret,
    },
    signal: AbortSignal.timeout(30_000),
  });
}

/** Turns work mode on with a device token minted by the signed-in page. */
export async function startWork(secret: string) {
  if (!/^dw_[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/i.test(secret)) return;
  // Never without the consent given in the extension's own settings.
  if (!(await hasWorkConsent())) return;
  await browser.storage.local.set({ [tokenKey]: secret });
  await browser.alarms.create(alarm, { periodInMinutes: 1 });
  void workLoop();
}

/** Turns work mode off; the device token is revoked on DataDeal too. */
export async function stopWork({ revoke = true } = {}) {
  const secret = await token();
  await browser.storage.local.remove(tokenKey);
  await browser.alarms.clear(alarm);
  await setStatus({ on: false, state: "off" });
  await closeScanWindow();
  if (secret && revoke)
    await api("/api/v1/volunteer/devices", secret, { method: "DELETE" }).catch(
      () => {},
    );
}

let running = false;

/** The job loop. Safe to call often: only one runs at a time. */
export async function workLoop() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const secret = await token();
      if (!secret) break;
      // Set up before consent was asked for (or the disclosure changed):
      // stop until the person agrees in the settings.
      if (!(await hasWorkConsent())) {
        await stopWork();
        break;
      }
      if (Date.now() - checkedAt > checkMs) {
        await setStatus({ on: true, state: "checking" });
        const blocker = await checkScanWindow().catch(() => "filter" as const);
        if (!(await token())) break;
        if (blocker) {
          // No jobs while something hides what DataDeal measures. Work goes
          // on by itself once the check passes.
          await closeScanWindow();
          await setStatus({ on: true, state: "blocked", blocker });
          await sleep(idleMs);
          continue;
        }
        checkedAt = Date.now();
      }
      await setStatus({ on: true, state: "asking" });
      const next = await api("/api/v1/volunteer/jobs/next", secret, {
        method: "POST",
      }).catch(() => null);
      if (!(await token())) break;
      if (next?.status === 401) {
        // The device was stopped elsewhere (or the account signed out).
        await stopWork({ revoke: false });
        break;
      }
      if (!next || (next.status !== 200 && next.status !== 204)) {
        await closeScanWindow();
        await setStatus({ on: true, state: "offline" });
        await sleep(idleMs);
        continue;
      }
      if (next.status === 204) {
        // Nothing to measure: no scan window stays open while waiting.
        await closeScanWindow();
        await setStatus({ on: true, state: "waiting" });
        await sleep(idleMs);
        continue;
      }
      const job = (await next.json()) as { id: string; domain: string };
      await setStatus({ on: true, state: "scanning", domain: job.domain });
      scanFailures.length = 0;
      let body: object = { skipped: true };
      let interfered: Interference | undefined;
      try {
        const {
          blocked: _blocked,
          interfered: found,
          ...result
        } = await runBrowserScan(job.domain, () => {}, { keepWindow: true });
        interfered = found;
        if (result.visits.length && !found) body = { upload: result };
      } catch {}
      // A blocker turned up mid-visit: the job goes back to the queue, and
      // the next round checks the scan window again before taking another.
      if (interfered) checkedAt = 0;
      await setStatus({ on: true, state: "sending", domain: job.domain });
      const sent = await api(
        `/api/v1/volunteer/jobs/${job.id}/result`,
        secret,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      ).catch(() => null);
      const outcome = (await sent?.json().catch(() => null)) as {
        status?: string;
      } | null;
      const { [statusKey]: status } =
        await browser.storage.local.get(statusKey);
      await browser.storage.local.set({
        [statusKey]: {
          ...(status as WorkStatus),
          last: {
            domain: job.domain,
            outcome:
              "upload" in body
                ? (outcome?.status ?? "unsent")
                : scanFailures[0]
                  ? "failed: " + scanFailures[0]
                  : "failed",
          },
        },
      });
    }
  } finally {
    running = false;
  }
}

/** Background start-up: resume work mode if it was on. */
export async function resumeWork() {
  browser.alarms.onAlarm.addListener((fired) => {
    if (fired.name === alarm) void workLoop();
  });
  if (await token()) {
    await browser.alarms.create(alarm, { periodInMinutes: 1 });
    void workLoop();
  }
}
