import { Label, Spinner, Switch } from "@heroui/react";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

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

/** Background work mode at a glance, with an off switch. */
export function WorkSwitch({ onOff }: { onOff: () => void }) {
  const [work, setWork] = useState<WorkStatus | null>(null);
  useEffect(() => {
    const read = () =>
      browser.runtime
        .sendMessage({ type: "datadeal-work-status" })
        .then((reply) =>
          setWork((reply as { work?: WorkStatus })?.work ?? null),
        )
        .catch(() => {});
    void read();
    const timer = setInterval(read, 2000);
    return () => clearInterval(timer);
  }, []);
  if (!work?.on) return null;
  const doing =
    work.state === "scanning"
      ? `Measuring ${work.domain ?? "a site"}`
      : work.state === "sending"
        ? "Sending a result"
        : work.state === "offline"
          ? "DataDeal is unreachable"
          : work.state === "blocked"
            ? work.blocker === "browser"
              ? "Paused: tracking protection hides trackers"
              : work.blocker === "extension"
                ? "Paused: an ad blocker hides trackers"
                : "Paused: a filter blocks trackers"
            : work.state === "checking"
              ? "Checking the scan window"
              : "Waiting for the next site";
  return (
    <div className="flex items-center gap-3">
      <Switch
        size="sm"
        isSelected
        onChange={() => {
          void browser.runtime
            .sendMessage({ type: "datadeal-work-stop" })
            .then(() => {
              setWork(null);
              onOff();
            });
        }}
      >
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Label className="text-xs font-medium">Work mode</Label>
        </Switch.Content>
      </Switch>
      <span className="ml-auto flex min-w-0 items-center gap-1.5 text-xs text-(--popup-muted)">
        {(work.state === "scanning" || work.state === "sending") && (
          <Spinner size="sm" aria-hidden="true" />
        )}
        <span className="truncate">{doing}</span>
      </span>
    </div>
  );
}
