"use client";

import { Button, Toast, toast } from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonVariants, linkVariants } from "@heroui/styles";
import { useClientReady } from "../../use-client-ready";
import { ReportIcon } from "./report-icon";

export function RequestScan({
  domain,
  active,
  available,
  label,
  prominent,
  compact = false,
  cost,
}: {
  domain: string;
  active: boolean;
  available: boolean;
  label: string;
  prominent: boolean;
  compact?: boolean;
  /**
   * What a scan costs this visitor; absent while points are off. Pro members
   * spend an included scan first; a rewarded ad earns points.
   */
  cost?: {
    signedIn: boolean;
    price: number;
    balance: number;
    included: number;
    /** Points refunded to this visitor for the latest, failed scan. */
    refunded: number;
    /** Rewarded ads can earn points here (only locally until Ad Manager). */
    adsAvailable: boolean;
    /** No worker can scan right now, so nothing is charged or queued. */
    paused: boolean;
  };
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const ready = useClientReady();
  if (active) return null;
  if (!available)
    return prominent ? (
      <p className="text-sm text-muted">
        The scan service is currently unavailable.
      </p>
    ) : null;
  if (cost && !cost.signedIn)
    return (
      <Link
        href={`/account?returnTo=${encodeURIComponent("/report/" + domain)}`}
        className={buttonVariants({
          variant: compact ? "ghost" : "primary",
          size: compact ? "sm" : "md",
          className: compact ? "gap-1.5 [&_svg]:size-4" : undefined,
        })}
      >
        <ReportIcon name="rescan" /> Sign in to {label.toLowerCase()}
      </Link>
    );
  const included = cost ? cost.included > 0 : false;
  const short = cost && !included && cost.balance < cost.price;
  async function request() {
    setBusy(true);
    try {
      const response = await fetch("/api/v1/domains/" + domain, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: crypto.randomUUID() }),
      });
      if (response.ok) {
        const { points } = await response.json().catch(() => ({}));
        toast.success("Scan requested", {
          description:
            points > 0
              ? `${points} points spent. You get them back if the scan fails.`
              : cost && cost.included > 0
                ? "Used one of your included Pro scans."
                : undefined,
        });
        router.refresh();
      } else {
        const { code } = await response.json().catch(() => ({}));
        const seconds = Number(response.headers.get("Retry-After"));
        const minutes = Math.ceil(seconds / 60);
        const hours = Math.ceil(seconds / 3600);
        const wait =
          minutes >= 60
            ? `${hours} ${hours === 1 ? "hour" : "hours"}`
            : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
        if (code === "insufficient_points") {
          toast.warning("Not enough points", {
            description: `A scan costs ${cost?.price ?? 150} points. Earn them by watching an ad, or buy a pack.`,
            actionProps: {
              children: "Get points",
              onPress: () => router.push("/account/rewards"),
            },
          });
          return;
        }
        if (code === "paused") {
          toast.warning("Scanning is paused", {
            description: "Nothing was charged. Try again later.",
          });
          router.refresh();
          return;
        }
        if (code === "sign_in") {
          router.push(
            `/account?returnTo=${encodeURIComponent("/report/" + domain)}`,
          );
          return;
        }
        const reason =
          code === "scan_in_progress"
            ? "A scan of this site is already running."
            : code === "domain_cooldown"
              ? "A scan was requested for this site recently."
              : code === "daily_limit"
                ? "You’ve reached your daily scan limit."
                : code === "hourly_limit"
                  ? "The hourly scan limit has been reached."
                  : code === "queue_full"
                    ? "The scan queue is full."
                    : code === "origin"
                      ? "This page’s address could not be verified. Reopen the report and try again."
                      : "The scan service is currently unavailable.";
        toast.warning(reason, {
          description:
            Number.isSafeInteger(seconds) && seconds > 0
              ? `Try again in about ${wait}.`
              : undefined,
        });
      }
    } catch {
      toast.danger("Could not reach the scan service");
    } finally {
      setBusy(false);
    }
  }

  if (cost?.paused)
    return compact ? (
      <Button
        className="gap-1.5 [&_svg]:size-4"
        variant="ghost"
        size="sm"
        isDisabled
        aria-label={`${label}: scanning is paused`}
      >
        <ReportIcon name="rescan" />
        <span className="max-sm:sr-only">{label}</span>
        <span className="font-normal text-muted max-sm:hidden">· paused</span>
      </Button>
    ) : (
      <div className="mt-2 grid justify-items-center gap-2 text-center">
        <Button variant="primary" isDisabled>
          <ReportIcon name="rescan" /> {label}
        </Button>
        <p className="text-xs text-muted">
          Scanning is paused right now, so nothing is charged. Try again later.
        </p>
      </div>
    );

  if (compact)
    return (
      <Button
        className="gap-1.5 [&_svg]:size-4"
        variant="ghost"
        size="sm"
        aria-label={
          cost
            ? `${label}, ${included ? "included in Pro" : `${cost.price} points`}`
            : label
        }
        isDisabled={!ready || busy}
        onPress={short ? () => router.push("/account/rewards") : request}
      >
        <ReportIcon name="rescan" />
        <span className="max-sm:sr-only">{label}</span>
        {cost && (
          <span className="font-normal text-muted max-sm:hidden">
            · {included ? "included" : `${cost.price} points`}
          </span>
        )}
      </Button>
    );

  const points = (value: number) => value.toLocaleString("en");
  return (
    <div className="mt-2 grid justify-items-center gap-2 text-center">
      {short ? (
        <Link
          href="/account/rewards"
          className={buttonVariants({ variant: "primary" })}
        >
          Get points to scan
        </Link>
      ) : (
        <Button
          variant="primary"
          isDisabled={!ready || busy}
          isPending={busy}
          onPress={request}
        >
          <ReportIcon name="rescan" /> {label}
        </Button>
      )}
      {cost && (
        <p className="text-xs text-muted">
          {cost.refunded > 0 && (
            <span className="text-success">
              Your {points(cost.refunded)} points were refunded.{" "}
            </span>
          )}
          {included
            ? `Included in Pro · ${cost.included} left this month`
            : short
              ? `A scan costs ${points(cost.price)} points, you have ${points(cost.balance)}.`
              : `${points(cost.price)} points · you have ${points(cost.balance)}`}
          {!included && !short && (
            <>
              {" · "}
              <Link href="/account/rewards" className={linkVariants().base()}>
                Get points
              </Link>
            </>
          )}
        </p>
      )}
    </div>
  );
}

export function ScanToastProvider() {
  return <Toast.Provider placement="top end" />;
}
