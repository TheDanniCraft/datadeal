"use client";

import { Button, Card, Modal, Spinner, toast } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { useState } from "react";
import { useRewardedAd } from "../../../lib/ads/rewarded-ad";
import { settleReward } from "../../../lib/ads/settle-reward";
import { ReportIcon } from "./report-icon";
import { announceRefusedScan } from "./scan-refused";

/**
 * A guest pays for one scan with one ad. The server first checks that the scan
 * can be queued, so nobody watches an ad for nothing.
 */
export function GuestScan({
  domain,
  label,
  compact,
  adUnit,
  accountHref,
  onEarned,
}: {
  domain: string;
  label: string;
  compact: boolean;
  adUnit: string;
  accountHref: string;
  /** The ad counted: the scan can be requested now. */
  onEarned(): Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"idle" | "checking" | "ad" | "saving">(
    "idle",
  );
  const [offerId, setOfferId] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const collect = async () => {
    setStep("saving");
    setUnconfirmed(false);
    try {
      await settleReward(adUnit, { id: offerId, host: domain });
    } catch {
      setUnconfirmed(true);
      setStep("idle");
      toast.danger("Your ad is not confirmed yet. Try again.");
      return;
    }
    await onEarned();
    setStep("idle");
  };
  useRewardedAd(adUnit, step === "ad", {
    offerId,
    onOpen: () => {},
    onGranted: () => void collect(),
    onStop: (_message, noInventory) => {
      setUnavailable(noInventory);
      setStep("idle");
    },
  });
  const start = async () => {
    setOpen(false);
    setStep("checking");
    try {
      const response = await fetch("/api/v1/rewards/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reserveScan", host: domain }),
      });
      if (!response.ok) {
        await announceRefusedScan(response);
        setStep("idle");
        return;
      }
      setOfferId((await response.json()).id);
      setStep("ad");
    } catch {
      setStep("idle");
      toast.danger("Could not reach the scan service");
    }
  };
  const busy = step !== "idle";
  return (
    <>
      <Button
        className={compact ? "gap-1.5 [&_svg]:size-4" : undefined}
        variant={compact ? "ghost" : "primary"}
        size={compact ? "sm" : "md"}
        isDisabled={busy}
        onPress={() => (unconfirmed ? void collect() : setOpen(true))}
      >
        {busy ? (
          <Spinner size="sm" color="current" aria-hidden="true" />
        ) : (
          <ReportIcon name="rescan" />
        )}
        {step === "checking"
          ? "Checking…"
          : step === "ad"
            ? "Loading video…"
            : step === "saving"
              ? "Requesting scan…"
              : unconfirmed
                ? "Confirm ad again"
                : label}
      </Button>
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container size="lg">
          <Modal.Dialog className="min-w-0">
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <Modal.Heading>Scan {domain}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="grid gap-3 sm:grid-cols-2">
                <Card
                  variant="secondary"
                  className="grid content-between gap-4"
                >
                  <div>
                    <h3 className="text-base font-semibold">
                      Continue as guest
                    </h3>
                    <p className="mt-1 mb-0 text-sm leading-relaxed text-muted">
                      {unavailable
                        ? "No ad is available right now. Try again later or sign in."
                        : "Watch one ad for one scan. If the scan fails, you can request it again without another ad for 24 hours."}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    className="min-h-11 w-full"
                    isDisabled={unavailable}
                    onPress={() => void start()}
                  >
                    <ReportIcon name="play" /> Watch as guest
                  </Button>
                </Card>
                <Card className="grid content-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold">
                      Sign in to use points
                    </h3>
                    <p className="mt-1 mb-0 text-sm leading-relaxed text-muted">
                      Pay for scans with points you earned or bought. You get
                      them back if a scan fails.
                    </p>
                  </div>
                  <a
                    className={buttonVariants({
                      className: "min-h-11 w-full",
                    })}
                    href={accountHref}
                  >
                    Sign in with email
                  </a>
                </Card>
              </div>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
