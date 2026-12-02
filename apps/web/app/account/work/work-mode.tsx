"use client";

import { Alert, Button, Chip, Spinner, buttonVariants } from "@heroui/react";
import { useCallback, useEffect, useState } from "react";
import {
  AccountCard,
  AccountEmpty,
  AccountRow,
  AccountSection,
  AccountStat,
} from "../account-ui";
import { LocalDate } from "../../../lib/local-date";
import { CappedList } from "../capped-list";

type HistoryJob = {
  id: string;
  domain: string;
  kind: "blocked" | "verify" | "recheck";
  outcome:
    "pending" | "accepted" | "disagreed" | "unconfirmed" | "expired" | null;
  at: string;
  points: number;
};
type Summary = {
  accepted: number;
  pending: number;
  points: number;
  history: HistoryJob[];
};
type WorkStatus = {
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
  blocker?: "extension" | "browser" | "filter";
};
type Readiness = {
  permissions: boolean;
  /** Firefox/Zen: each visit runs in a throwaway container. */
  containers?: boolean;
  privateWindows: boolean;
  /** Older extension versions don't report background work mode. */
  work?: WorkStatus;
  /** Set by versions that ask for the permissions in the extension. */
  needsPermissions?: boolean;
};
type Phase =
  | { kind: "checking" }
  | { kind: "no-extension" }
  | { kind: "setup"; readiness: Readiness | null }
  | { kind: "ready"; work: WorkStatus };

/** How each job shows in the history. */
const outcomeChip: Record<
  string,
  { label: string; color: "success" | "default" | "danger" | "warning" }
> = {
  accepted: { label: "Confirmed", color: "success" },
  pending: { label: "Waiting", color: "warning" },
  disagreed: { label: "No match", color: "danger" },
  unconfirmed: { label: "Not checked", color: "default" },
  expired: { label: "Not finished", color: "default" },
};
const outcomeNote: Record<string, string> = {
  accepted: "Confirmed",
  pending: "Waiting for a second scan to confirm it",
  disagreed: "Did not match the other scan",
  unconfirmed: "Could not be measured or checked",
  expired: "The scan stopped before it finished",
};
/**
 * Why work mode paused: something in the browser or network hides the
 * trackers and consent managers it measures, so its results would be wrong.
 */
const blockerText: Record<NonNullable<WorkStatus["blocker"]>, string> = {
  extension:
    "Paused: an ad or tracker blocker is blocking scripts in the scan window, so results would be wrong. In Chrome or Edge, open Manage extensions, choose the blocker and turn off “Allow in Incognito”. In Firefox, pause the blocker while work mode runs. Work mode continues by itself once the check passes.",
  browser:
    "Paused: the browser's tracking protection is blocking trackers in the scan window, so results would be wrong. In Firefox, turn on container tabs (Settings → General → Tabs) so work mode can use a container instead of a private window, and keep Enhanced Tracking Protection on Standard. Work mode continues by itself once the check passes.",
  filter:
    "Paused: tracker and consent-manager scripts can't be reached from the scan window. A network filter such as Pi-hole, a DNS blocker or a VPN's ad blocking may be blocking them, which would make results wrong. Work mode continues by itself once the check passes.",
};

const stateText: Record<
  WorkStatus["state"],
  (domain?: string, blocker?: WorkStatus["blocker"]) => string
> = {
  off: () =>
    "Runs in the background, even with this page closed, until you stop it. Scans use their own scan window.",
  asking: () => "Asking the queue for the next site…",
  scanning: (domain) => `Measuring ${domain ?? "a site"} in the scan window…`,
  sending: (domain) => `Sending the result for ${domain ?? "the site"}…`,
  waiting: () =>
    "Nothing needs a browser right now. Checking again in a minute.",
  offline: () =>
    "DataDeal is not reachable right now. Trying again in a minute.",
  checking: () => "Checking that the scan window sees websites as they are…",
  blocked: (_domain, blocker) => blockerText[blocker ?? "filter"],
};

/** Talks to the extension through its bridge on this page. */
function request<T>(type: string, reply: string, extra = {}, timeout = 1500) {
  return new Promise<T | null>((resolve) => {
    const done = (value: T | null) => {
      window.removeEventListener("message", listen);
      clearTimeout(timer);
      resolve(value);
    };
    const listen = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) return;
      const data = event.data as { source?: string; type?: string };
      if (data?.source === "datadeal-extension" && data.type === reply)
        done(event.data as T);
    };
    const timer = setTimeout(() => done(null), timeout);
    window.addEventListener("message", listen);
    window.postMessage(
      { source: "datadeal-page", type, ...extra },
      location.origin,
    );
  });
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The control panel for work mode. The extension runs the jobs in its
 * background; this page starts and stops it and shows what it is doing and
 * the points it earned.
 */
export function WorkMode({
  initial,
  extensionUrl,
}: {
  initial: Summary;
  extensionUrl?: string;
}) {
  const [summary, setSummary] = useState(initial);
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    const pong = await request<{ work?: boolean }>("ping", "pong");
    if (!pong) return setPhase({ kind: "no-extension" });
    const reply = await request<{ status: Readiness | null }>(
      "work-status",
      "work-status",
    );
    const readiness = reply?.status ?? null;
    if (!readiness?.work) return setPhase({ kind: "setup", readiness: null });
    if (
      !readiness.permissions ||
      (!readiness.containers && !readiness.privateWindows)
    )
      return setPhase({ kind: "setup", readiness });
    setPhase({ kind: "ready", work: readiness.work });
  }, []);

  const refreshSummary = useCallback(async () => {
    const response = await fetch("/api/v1/volunteer/summary", {
      cache: "no-store",
    }).catch(() => null);
    if (response?.ok) setSummary((await response.json()) as Summary);
  }, []);

  // Follow the extension's background work and the history while open.
  useEffect(() => {
    void check();
    const status = setInterval(() => void check(), 3000);
    const history = setInterval(() => void refreshSummary(), 10_000);
    return () => {
      clearInterval(status);
      clearInterval(history);
    };
  }, [check, refreshSummary]);

  const start = async () => {
    setBusy(true);
    const response = await fetch("/api/v1/volunteer/devices", {
      method: "POST",
    }).catch(() => null);
    const device = (await response?.json().catch(() => null)) as {
      token?: string;
    } | null;
    if (device?.token)
      window.postMessage(
        { source: "datadeal-page", type: "work-start", token: device.token },
        location.origin,
      );
    await pause(800);
    await check();
    setBusy(false);
  };
  const stop = async () => {
    setBusy(true);
    window.postMessage(
      { source: "datadeal-page", type: "work-stop" },
      location.origin,
    );
    await pause(800);
    await check();
    await refreshSummary();
    setBusy(false);
  };

  const work = phase.kind === "ready" ? phase.work : undefined;
  const active =
    work?.on &&
    (work.state === "checking" ||
      work.state === "asking" ||
      work.state === "scanning" ||
      work.state === "sending");
  return (
    <>
      <AccountCard>
        <AccountStat
          label="Earned in work mode"
          value={
            <>
              {summary.points.toLocaleString("en")}{" "}
              <span className="text-sm font-normal text-muted">points</span>
            </>
          }
          note={`${summary.accepted} confirmed · ${summary.pending} waiting for confirmation`}
        />
        <AccountRow
          title={work?.on ? "Work mode is on" : "Work mode is off"}
          description={
            phase.kind === "checking"
              ? "Looking for the DataDeal extension…"
              : phase.kind === "no-extension"
                ? "Work mode runs in the DataDeal browser extension. Install it, then come back to this page."
                : phase.kind === "setup"
                  ? "Your browser needs one setup step first (see below)."
                  : stateText[phase.work.on ? phase.work.state : "off"](
                      phase.work.domain,
                      phase.work.blocker,
                    )
          }
        >
          {active && <Spinner size="sm" aria-label="Working" />}
          {work?.on ? (
            <Button
              variant="secondary"
              isPending={busy}
              onPress={() => void stop()}
            >
              Stop
            </Button>
          ) : phase.kind === "no-extension" ? (
            extensionUrl ? (
              <a className={buttonVariants()} href={extensionUrl}>
                Get the extension
              </a>
            ) : (
              <Button variant="secondary" onPress={() => void check()}>
                Check again
              </Button>
            )
          ) : (
            <Button
              isDisabled={phase.kind !== "ready"}
              isPending={busy}
              onPress={() => void start()}
            >
              Start work mode
            </Button>
          )}
        </AccountRow>
      </AccountCard>

      {phase.kind === "setup" && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {!phase.readiness
                ? "Update the DataDeal extension"
                : "One setup step before work mode can start"}
            </Alert.Title>
            <Alert.Description>
              {!phase.readiness ? (
                "Install the latest version of the extension, then reload this page."
              ) : !phase.readiness.permissions ? (
                "Work mode needs to see network requests and cookies in its scan window. Grant permissions opens the extension's settings, where your browser asks."
              ) : (
                <>
                  Allow the extension in private windows: in Chrome or Edge turn
                  on <strong>Allow in Incognito</strong> on the extension&apos;s
                  details page; in Firefox set{" "}
                  <strong>Run in Private Windows</strong> to Allow in{" "}
                  <code>about:addons</code>.
                </>
              )}
            </Alert.Description>
            <div className="mt-2 flex flex-wrap gap-2">
              {phase.readiness && !phase.readiness.permissions && (
                <Button
                  size="sm"
                  onPress={() =>
                    window.postMessage(
                      { source: "datadeal-page", type: "work-setup" },
                      location.origin,
                    )
                  }
                >
                  Grant permissions
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                onPress={() => void check()}
              >
                Check again
              </Button>
            </div>
          </Alert.Content>
        </Alert>
      )}

      <AccountSection title="Scan history">
        {summary.history.length ? (
          <AccountCard>
            <CappedList>
              {summary.history.map((job) => {
                const chip = outcomeChip[job.outcome ?? ""];
                // The chip already says "Confirmed" unless it shows points.
                const note = !job.outcome
                  ? "Measuring now"
                  : job.outcome === "accepted" && job.points <= 0
                    ? null
                    : outcomeNote[job.outcome];
                return (
                  <AccountRow
                    key={job.id}
                    title={job.domain}
                    description={
                      <>
                        <LocalDate
                          value={job.at}
                          options={{
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }}
                        />
                        {note && " · " + note}
                      </>
                    }
                  >
                    {chip ? (
                      <Chip color={chip.color} variant="soft" size="sm">
                        {job.outcome === "accepted" && job.points > 0
                          ? `+${job.points}`
                          : chip.label}
                      </Chip>
                    ) : (
                      <Spinner size="sm" aria-label="Measuring" />
                    )}
                  </AccountRow>
                );
              })}
            </CappedList>
          </AccountCard>
        ) : (
          <AccountEmpty symbol="work" title="No scans yet">
            Sites your browser measures appear here with the points they earned.
          </AccountEmpty>
        )}
      </AccountSection>
    </>
  );
}
