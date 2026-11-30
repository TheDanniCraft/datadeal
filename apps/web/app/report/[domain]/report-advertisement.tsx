"use client";

import { Alert, Button, Card } from "@heroui/react";
import Link from "next/link";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { adsenseClient } from "../../../lib/ads/adsense";
import {
  mountGoogleDisplayAd,
  type DisplayAdFailure,
} from "../../../lib/ads/google-display";
import { useTcfConsent } from "../../../lib/ads/use-tcf-consent";
import { linkVariants } from "@heroui/styles";

const dismissalKey = "datadeal-ad-notice-dismissed";

function FundingNotice() {
  const [visible, setVisible] = useState(false);
  const title = useId();
  useLayoutEffect(() => {
    try {
      setVisible(sessionStorage.getItem(dismissalKey) !== "1");
    } catch {
      setVisible(true);
    }
  }, []);
  function dismiss() {
    setVisible(false);
    try {
      sessionStorage.setItem(dismissalKey, "1");
    } catch {
      /* Storage can be disabled. */
    }
  }
  if (!visible) return null;
  return (
    <dialog
      open
      aria-modal="false"
      aria-labelledby={title}
      onKeyDown={(event) => {
        if (event.key === "Escape") dismiss();
      }}
      className="fixed inset-auto end-3 bottom-3 z-40 m-0 w-[min(24rem,calc(100vw-1.5rem))] bg-transparent p-0 text-sm sm:end-6 sm:bottom-6"
    >
      <Card className="p-2 shadow-lg">
        <Alert className="bg-transparent shadow-none">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title
              id={title}
              render={(props) => <h2 {...props} />}
              className="m-0 text-base font-semibold"
            >
              Help fund the next scan
            </Alert.Title>
            <Alert.Description className="leading-relaxed">
              The ad could not load. If you use an ad blocker, you can allow
              DataDeal to help cover browser scans and analysis. The free report
              is still available.
            </Alert.Description>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link
                className={linkVariants().base()}
                href="/advertising-disclosure#browser-privacy"
              >
                Ad settings
              </Link>
              <Link className={linkVariants().base()} href="/pricing">
                Ad-free Pro
              </Link>
              <Button size="sm" variant="secondary" onPress={dismiss}>
                Close
              </Button>
            </div>
          </Alert.Content>
        </Alert>
      </Card>
    </dialog>
  );
}

type Format = "banner" | "rail";

/**
 * The labelled frame shared by AdSense units and local sample units. The
 * label and the reserved space only show once an ad has filled the slot.
 */
function AdFrame({
  format,
  side,
  children,
}: {
  format: Format;
  side?: "left" | "right";
  children: ReactNode;
}) {
  const unit = useRef<HTMLDivElement>(null);
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const element = unit.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setFilled(element.offsetHeight > 0),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const label = filled && (
    <small className="text-xs text-muted">Advertisement</small>
  );
  if (format === "rail")
    // Only on wide screens, outside the 50rem report column.
    return (
      <aside
        aria-label="Advertisement"
        className={
          "fixed top-24 hidden w-[160px] min-[1280px]:block " +
          (side === "left"
            ? "left-[calc(50%-25rem-160px-2rem)]"
            : "right-[calc(50%-25rem-160px-2rem)]")
        }
      >
        {label}
        <div ref={unit} className="mt-1">
          {children}
        </div>
      </aside>
    );
  return (
    // Small units (e.g. 320×50) sit centred under their label.
    <aside
      className={"grid justify-items-center" + (filled ? " my-6" : "")}
      aria-label="Advertisement"
    >
      {label}
      <div
        ref={unit}
        className="mt-1 flex w-full justify-center [&_div]:mx-auto [&_iframe]:mx-auto [&_ins]:mx-auto"
      >
        {children}
      </div>
    </aside>
  );
}

type AdsByGoogle = { push(options: object): void };

/** One responsive AdSense unit. Google's consent message decides what it may show. */
function AdSenseSlot({
  slot,
  format,
  side,
}: {
  slot: string;
  format: Format;
  side?: "left" | "right";
}) {
  const unit = useRef<HTMLModElement>(null);
  const [state, setState] = useState<"shown" | "unfilled" | "blocked">("shown");
  useEffect(() => {
    const element = unit.current;
    if (!element) return;
    // A hidden rail (narrow screen) has no width for AdSense to fill.
    if (!element.offsetWidth) {
      setState("unfilled");
      return;
    }
    // Strict Mode replays effects on the same element: request it once.
    if (!element.dataset.datadealRequested) {
      element.dataset.datadealRequested = "1";
      try {
        const scope = window as Window & { adsbygoogle?: AdsByGoogle };
        (scope.adsbygoogle = scope.adsbygoogle || ([] as AdsByGoogle)).push({});
      } catch {
        setState("unfilled");
        return;
      }
    }
    const check = () => {
      if (element.dataset.adStatus === "unfilled") setState("unfilled");
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(element, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });
    // adsbygoogle.js marks every unit it processes; none means it was blocked.
    const deadline = window.setTimeout(() => {
      if (!element.dataset.adsbygoogleStatus) setState("blocked");
    }, 6000);
    return () => {
      observer.disconnect();
      window.clearTimeout(deadline);
    };
  }, []);
  if (state === "blocked")
    return format === "banner" ? <FundingNotice /> : null;
  if (state === "unfilled") return null;
  return (
    <AdFrame format={format} side={side}>
      <ins
        ref={unit}
        className="adsbygoogle w-full"
        style={{ display: "block" }}
        data-ad-client={adsenseClient}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </AdFrame>
  );
}

/** Google's sample GPT unit, for local development only. */
function SampleSlot({
  path,
  format,
  side,
}: {
  path: string;
  format: Format;
  side?: "left" | "right";
}) {
  const id = "gpt-" + useId();
  const slot = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState<DisplayAdFailure>();
  useLayoutEffect(() => {
    if (!failure && slot.current)
      return mountGoogleDisplayAd(slot.current, path, setFailure, format);
  }, [path, failure, format]);

  if (failure)
    return failure === "load_failed" && format === "banner" ? (
      <FundingNotice />
    ) : null;
  return (
    <AdFrame format={format} side={side}>
      <div id={id} ref={slot} className="w-full" />
    </AdFrame>
  );
}

function SampleAdvertisement(props: {
  path: string;
  format: Format;
  side?: "left" | "right";
}) {
  return useTcfConsent() === "allowed" ? <SampleSlot {...props} /> : null;
}

export function ReportAdvertisement({
  slot,
  samplePath,
  format = "banner",
  side,
}: {
  /** AdSense ad unit id. Without one nothing renders. */
  slot?: string;
  /** Google's sample GPT unit (local development only). */
  samplePath?: string;
  format?: Format;
  side?: "left" | "right";
}) {
  if (samplePath)
    return (
      <SampleAdvertisement path={samplePath} format={format} side={side} />
    );
  return slot ? <AdSenseSlot slot={slot} format={format} side={side} /> : null;
}
