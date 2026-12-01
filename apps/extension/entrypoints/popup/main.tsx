import "../../lib/zod-setup";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Link,
  Separator,
  Spinner,
  buttonVariants,
} from "@heroui/react";
import {
  comparableReport,
  publishPopupRating,
  type Rating,
} from "../../lib/popup-rating";
import { tileColors } from "../../lib/score-icon";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { WorkSwitch } from "./work-switch";
import { WorkSetup } from "../../lib/work-setup";
import {
  domainLookup,
  isActiveScan,
  privacyPreference,
  scenarioLabel,
  noChoiceVisitLabel,
  type DomainLookup,
} from "@datadeal/contracts";
import "./style.css";

declare const DATADEAL_REPORT_ORIGIN: string;
const origin = DATADEAL_REPORT_ORIGIN;
const checkingMessage = "Checking the active website…";

function Popup() {
  const [host, setHost] = useState<string | null>(null);
  const [result, setResult] = useState<DomainLookup | null>(null);
  const [message, setMessage] = useState(checkingMessage);
  const [minimizeData, setMinimizeData] = useState(false);
  // While work mode runs, its switch replaces the Earn points button.
  const [workOn, setWorkOn] = useState(false);
  useEffect(() => {
    void browser.runtime
      .sendMessage({ type: "datadeal-work-status" })
      .then((reply) =>
        setWorkOn(Boolean((reply as { work?: { on?: boolean } })?.work?.on)),
      )
      .catch(() => {});
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pollingStarted = Date.now();
    let tabId: number | undefined;

    async function refresh(domain: string) {
      const response = await fetch(
        origin + "/api/v1/domains/" + encodeURIComponent(domain),
        {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(5000),
          ]),
        },
      );
      if (!response.ok) throw new Error("Lookup failed");
      const parsed = domainLookup.parse(await response.json());
      if (controller.signal.aborted) return;
      setResult({ ...parsed, report: comparableReport(parsed.report) });
      if (tabId !== undefined) void publishPopupRating(tabId, domain, parsed);
      if (isActiveScan(parsed.state)) {
        const progress =
          parsed.state === "queued" ? "Scan queued." : "Scan in progress.";
        setMessage(
          parsed.report ? progress + " Showing the previous report." : progress,
        );
        if (Date.now() - pollingStarted < 60_000) {
          timer = setTimeout(() => void refresh(domain).catch(showError), 4000);
        } else {
          setMessage(
            parsed.report
              ? "Scan still in progress. Showing the previous report."
              : "Scan still in progress. Open the report for updates.",
          );
        }
      } else if (parsed.state === "failed") {
        setMessage(
          parsed.report
            ? "The latest scan failed. Showing the previous report."
            : "The latest scan failed.",
        );
      } else {
        setMessage(
          parsed.latestUnratedScan
            ? "The newer scan gathered too little evidence for a rating. Showing the last rated report."
            : parsed.report
              ? ""
              : "No report available yet.",
        );
      }
    }

    function showError() {
      if (!controller.signal.aborted)
        setMessage("Could not reach DataDeal. Open the report to try again.");
    }

    async function syncPrivacyProfile() {
      const response = await fetch(origin + "/api/v1/account/privacy-profile", {
        cache: "no-store",
        credentials: "include",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
      });
      if (!response.ok) return;
      const profile = privacyPreference.safeParse(await response.json());
      if (!controller.signal.aborted && profile.success)
        setMinimizeData(profile.data === "data_minimization");
    }

    async function load() {
      const [tab] = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });
      const url = tab?.url ? new URL(tab.url) : null;
      const domain =
        url && ["http:", "https:"].includes(url.protocol)
          ? (await import("tldts")).getDomain(url.hostname, {
              allowPrivateDomains: true,
            })
          : null;
      if (!tab || !domain) {
        setMessage("Open a public website to see its report.");
        return;
      }
      if (controller.signal.aborted) return;
      tabId = tab.id;
      setHost(domain);
      void syncPrivacyProfile().catch(() => {});
      await refresh(domain);
    }

    void load().catch(showError);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);
  const report = result?.report;
  const reportUrl = origin + "/report/" + encodeURIComponent(host ?? "");
  // One short takeaway; the report page has the full explanation and sources.
  const takeaway =
    report?.warnings[0] ??
    report?.visitorSummary?.[0]?.text ??
    report?.practiceTakeaway?.summary ??
    report?.browserSummary ??
    report?.consentTakeaway?.text;
  return (
    <>
      <header className="flex items-center gap-2 bg-surface px-3 py-2">
        <img src="/icon/32.png" alt="" width={20} height={20} />
        <h1 className="text-sm font-semibold tracking-tight">DataDeal</h1>
        {host && (
          <span className="ml-auto truncate text-xs font-medium text-(--popup-muted)">
            {host}
          </span>
        )}
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          className={host ? "" : "ml-auto"}
          aria-label="Settings"
          onPress={() => void browser.runtime.openOptionsPage()}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
          </svg>
        </Button>
      </header>
      <Separator />
      <main className="grid gap-2.5 p-3">
        {report ? (
          <section className="grid gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                size="lg"
                className="size-16 rounded-2xl"
                aria-label={
                  report.score === null
                    ? "Unrated"
                    : `${report.score} out of 100, ${report.grade}`
                }
              >
                <Avatar.Fallback
                  className="text-3xl font-bold text-white tabular-nums"
                  style={{
                    background:
                      report.score === null
                        ? "var(--muted)"
                        : tileColors[report.grade as Rating["grade"]],
                  }}
                >
                  {report.score ?? "–"}
                </Avatar.Fallback>
              </Avatar>
              <div className="grid min-w-0 gap-0.5">
                <span
                  className="text-base leading-tight font-semibold"
                  style={{
                    color:
                      report.score === null
                        ? undefined
                        : tileColors[report.grade as Rating["grade"]],
                  }}
                >
                  {report.score === null ? "Unrated" : report.grade}
                </span>
                {report.score != null && report.headlineScenario && (
                  <span className="text-xs text-(--popup-muted)">
                    {report.noChoiceVisit
                      ? noChoiceVisitLabel
                      : scenarioLabel[report.headlineScenario]}
                  </span>
                )}
              </div>
            </div>
            <p className="line-clamp-2 text-sm leading-snug font-medium">
              {report.verdict}
            </p>
            {takeaway && takeaway !== report.verdict && (
              <Card className="rounded-xl p-3 shadow-none">
                <Card.Content>
                  <p className="line-clamp-3 text-xs leading-relaxed text-(--popup-muted)">
                    {takeaway}
                  </p>
                </Card.Content>
              </Card>
            )}
          </section>
        ) : message === checkingMessage ? (
          <div className="flex items-center gap-2 py-2 text-sm">
            <Spinner size="sm" aria-hidden />
            <span>{message}</span>
          </div>
        ) : (
          <Alert status="default">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{message}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
        {report && message && (
          <Alert status="default">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{message}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
        {minimizeData && report && (
          <p className="text-xs text-(--popup-muted)">
            Your privacy profile: skip optional fields here.
          </p>
        )}
        {host && (
          <Link
            className={buttonVariants({
              variant: "primary",
              size: "sm",
              className: "w-full text-accent-foreground! no-underline",
            })}
            target="_blank"
            rel="noreferrer"
            href={reportUrl}
          >
            {!result || report
              ? "Read more"
              : isActiveScan(result.state)
                ? "Open scan status"
                : "Request a scan"}
            <Link.Icon aria-hidden="true" />
          </Link>
        )}
      </main>
      <Separator />
      <footer className="grid gap-2 bg-surface p-3">
        <WorkSetup />
        <WorkSwitch onOff={() => setWorkOn(false)} />
        {!workOn && (
          <Link
            className={buttonVariants({
              variant: "secondary",
              size: "sm",
              className: "w-full justify-between text-foreground! no-underline",
            })}
            target="_blank"
            rel="noreferrer"
            href={origin + "/account/work"}
          >
            <span className="flex items-center gap-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-4 text-(--rating-mixed)"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="8" />
                <path d="M12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" />
              </svg>
              Earn points
            </span>
            <span className="text-xs text-(--popup-muted)">
              up to 25 per scan
            </span>
          </Link>
        )}
      </footer>
    </>
  );
}

const themePreference = window.matchMedia("(prefers-color-scheme: dark)");
function applySystemTheme() {
  const root = document.documentElement;
  root.classList.toggle("dark", themePreference.matches);
  root.dataset.theme = themePreference.matches ? "mouve-dark" : "mouve-light";
}
applySystemTheme();
themePreference.addEventListener("change", applySystemTheme);

createRoot(document.getElementById("root")!).render(<Popup />);
