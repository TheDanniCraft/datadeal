import "../../lib/zod-setup";
import { Alert, Button, Label, ProgressBar, Spinner } from "@heroui/react";
import { createRoot } from "react-dom/client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { browser } from "wxt/browser";
import { siteDomain } from "@datadeal/contracts";
import {
  browserScanPermissions,
  checkScanWindow,
  containersAvailable,
  runBrowserScan,
  scanFailures,
  type Interference,
  type ScanProgress,
} from "../../lib/browser-scan";
import "./style.css";

const params = new URLSearchParams(location.search);
const domain = siteDomain.safeParse(params.get("domain")).data;
const returnTab = Number(params.get("tab"));
// Work mode: started by the DataDeal work page, one job after another.
const work = params.get("work") === "1";

/** Tells the work page that this job produced no upload, and why. */
async function reportProblem(problem: "blocked" | "unavailable" | "setup") {
  await browser.tabs
    .sendMessage(returnTab, {
      type: "datadeal-browser-scan-result",
      problem,
      detail: scanFailures.join(" · ") || undefined,
    })
    .catch(() => {});
}

type Stage =
  | { kind: "checking" }
  | { kind: "permissions" }
  | { kind: "private" }
  | { kind: "ready" }
  | { kind: "scanning"; progress: ScanProgress }
  | { kind: "sent" }
  | { kind: "failed"; message: string };

/** Why the scan window can't see sites as they are, and what to do. */
const interferenceMessage: Record<Interference, string> = {
  extension:
    "An ad or tracker blocker is blocking scripts in the private scan window, so the measurement would be wrong. In Chrome or Edge, open Manage extensions, choose the blocker and turn off “Allow in Incognito”. In Firefox, pause the blocker, then try again.",
  browser:
    "Your browser's tracking protection is blocking trackers in the scan window, so the measurement would be wrong. In Firefox, turn on container tabs (Settings → General → Tabs) and keep Enhanced Tracking Protection on Standard, then try again.",
  filter:
    "Tracker and consent-manager scripts can't be reached from the scan window. A network filter such as Pi-hole, a DNS blocker or a VPN's ad blocking may be blocking them, which would make the measurement wrong.",
};

const scenarioLabel = {
  default: "Visit before any cookie choice",
  rejected: "Visit after Reject",
  accepted: "Visit after Accept all",
} as const;

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-xl gap-4 px-6 py-12 text-sm leading-relaxed">
      <h1 className="m-0 text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

function App() {
  const [stage, setStage] = useState<Stage>({ kind: "checking" });
  const check = useCallback(async () => {
    if (!(await browser.permissions.contains(browserScanPermissions)))
      return setStage({ kind: "permissions" });
    // Containers keep each visit apart; only without them does the scan need
    // a private window of its own.
    if (!(await containersAvailable())) {
      if (!(await browser.extension.isAllowedIncognitoAccess()))
        return setStage({ kind: "private" });
    }
    setStage({ kind: "ready" });
  }, []);
  // In work mode a setup step needs the person: show this tab and pause.
  useEffect(() => {
    if (work && ["permissions", "private"].includes(stage.kind)) {
      void reportProblem("setup");
      void browser.tabs.getCurrent().then((tab) => {
        if (tab?.id !== undefined)
          void browser.tabs.update(tab.id, { active: true });
      });
    }
  }, [stage.kind]);
  useEffect(() => {
    void check();
  }, [check]);

  const start = async () => {
    if (!domain) return;
    try {
      const blocker = await checkScanWindow().catch(() => "filter" as const);
      const upload = blocker
        ? undefined
        : await runBrowserScan(
            domain,
            (progress) => setStage({ kind: "scanning", progress }),
            { keepWindow: work },
          );
      const interfered = blocker ?? upload?.interfered;
      if (interfered || !upload) {
        if (work) {
          await reportProblem("unavailable");
          return window.close();
        }
        return setStage({
          kind: "failed",
          message: interferenceMessage[interfered ?? "filter"],
        });
      }
      const { blocked, interfered: _interfered, ...result } = upload;
      if (!result.visits.length) {
        if (work) {
          await reportProblem(blocked ? "blocked" : "unavailable");
          return window.close();
        }
        return setStage({
          kind: "failed",
          message: blocked
            ? `${domain} showed a bot check instead of its pages, so there is nothing to measure. Try again later.`
            : `${domain} did not load in the private window. Try again in a moment.`,
        });
      }
      await browser.tabs.sendMessage(returnTab, {
        type: "datadeal-browser-scan-result",
        upload: result,
      });
      setStage({ kind: "sent" });
      if (work) return window.close();
      await browser.tabs.update(returnTab, { active: true }).catch(() => {});
      setTimeout(() => window.close(), 1500);
    } catch {
      if (work) {
        await reportProblem("unavailable");
        return window.close();
      }
      setStage({
        kind: "failed",
        message:
          "The scan stopped unexpectedly. Keep the DataDeal report tab open and try again.",
      });
    }
  };

  // Work mode starts on its own once the browser is ready.
  const started = useRef(false);
  useEffect(() => {
    if (work && stage.kind === "ready" && !started.current) {
      started.current = true;
      void start();
    }
  });

  if (!domain)
    return <Shell title="Nothing to scan">This link is missing a site.</Shell>;
  return (
    <Shell title={`Scan ${domain} from your browser`}>
      {stage.kind === "checking" && (
        <div className="flex items-center gap-2">
          <Spinner size="sm" aria-hidden />
          <p className="m-0">Checking your browser…</p>
        </div>
      )}
      {stage.kind === "permissions" && (
        <>
          <p>
            DataDeal opens {domain} in a private window, presses its cookie
            buttons like a visitor would and notes which companies it contacts.
            For that it needs to see network requests and cookies in that
            window.
          </p>
          <Button
            onPress={async () => {
              await browser.permissions.request(browserScanPermissions);
              void check();
            }}
          >
            Allow and continue
          </Button>
        </>
      )}
      {stage.kind === "private" && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content className="gap-2">
            <Alert.Description>
              The scan runs in a private window so it starts clean and never
              touches your own logins. Browsers only let you switch this on
              yourself:
            </Alert.Description>
            <ol className="m-0 list-decimal space-y-1 ps-5">
              <li>Open the DataDeal extension&apos;s details page.</li>
              <li>
                Turn on <strong>Allow in Incognito</strong> (Chrome, Edge) or{" "}
                <strong>Run in Private Windows</strong> (Firefox).
              </li>
              <li>Come back to this tab.</li>
            </ol>
            <div className="flex flex-wrap gap-2">
              {/Chrome|Edg/.test(navigator.userAgent) && (
                <Button
                  variant="secondary"
                  onPress={() =>
                    void browser.tabs.create({
                      url: "chrome://extensions/?id=" + browser.runtime.id,
                    })
                  }
                >
                  Open extension details
                </Button>
              )}
              <Button onPress={() => void check()}>I switched it on</Button>
            </div>
          </Alert.Content>
        </Alert>
      )}
      {stage.kind === "ready" && (
        <>
          <p>
            Three short visits in a private window: before any cookie choice,
            after Reject and after Accept all. It takes about half a minute.
            Only cookie names and the companies contacted are sent, never cookie
            values or anything about you.
          </p>
          <Button onPress={() => void start()}>Start scan</Button>
        </>
      )}
      {stage.kind === "scanning" && (
        <ProgressBar
          size="sm"
          value={stage.progress.index}
          maxValue={stage.progress.total}
        >
          <Label>
            {stage.progress.scenario
              ? scenarioLabel[stage.progress.scenario] + "…"
              : "Finishing…"}
          </Label>
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      )}
      {stage.kind === "sent" && (
        <p>Done. The results are on their way to your DataDeal report tab.</p>
      )}
      {stage.kind === "failed" && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content className="gap-2">
            <Alert.Title>{stage.message}</Alert.Title>
            <Button onPress={() => void check()}>Try again</Button>
          </Alert.Content>
        </Alert>
      )}
    </Shell>
  );
}

// DataDeal's own theme, following the system light or dark setting.
const themePreference = window.matchMedia("(prefers-color-scheme: dark)");
function applySystemTheme() {
  const root = document.documentElement;
  root.classList.toggle("dark", themePreference.matches);
  root.dataset.theme = themePreference.matches ? "mouve-dark" : "mouve-light";
}
applySystemTheme();
themePreference.addEventListener("change", applySystemTheme);

createRoot(document.getElementById("root")!).render(<App />);
