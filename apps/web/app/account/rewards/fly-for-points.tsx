"use client";

import { Button, Spinner, buttonVariants, toast } from "@heroui/react";
import { useState } from "react";
import { flightCap } from "@datadeal/contracts/paper-plane";
import { settleReward } from "../../../lib/ads/settle-reward";
import { FlightOdds } from "../../rewards/flight-odds";
import { useTcfConsent } from "../../../lib/ads/use-tcf-consent";
import { PrivacySettingsLink } from "../../../lib/ads/privacy-settings";
import { useRewardedAd } from "../../../lib/ads/rewarded-ad";
import { RewardModal } from "../../rewards/reward-modal";
import { ReportIcon } from "../../report/[domain]/report-icon";
import { AccountCard, AccountRow, AccountSection } from "../account-ui";

/**
 * Earn points without a report: every fully watched ad gives one
 * paper-plane flight.
 */
export function FlyForPoints({
  adUnit,
  freeFlights,
}: {
  adUnit: string;
  freeFlights: string[];
}) {
  const consent = useTcfConsent();
  // Flights already earned (e.g. chosen after an ad on a report) fly free.
  const [played, setPlayed] = useState(0);
  const remaining = freeFlights.slice(played);
  const flyFree = () => {
    const next = remaining[0];
    if (!next) return;
    setPlayed((count) => count + 1);
    setRewardId(next);
  };
  const [requested, setRequested] = useState(false);
  const [saving, setSaving] = useState(false);
  const [intent, setIntent] = useState("");
  const [rewardId, setRewardId] = useState<string | null>(null);

  useRewardedAd(adUnit, requested, {
    offerId: intent,
    onOpen: () => {},
    onGranted: () => void complete(intent),
    onStop: () => setRequested(false),
  });

  async function complete(id: string) {
    setRequested(false);
    setSaving(true);
    try {
      const reward = await settleReward(adUnit, { id });
      if (reward !== "unlocked") setRewardId(reward.id);
    } catch {
      toast.danger("Flight not confirmed yet.", {
        description: "Reload in a minute: a confirmed flight waits here.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function start() {
    setRewardId(null);
    setSaving(true);
    try {
      const response = await fetch("/api/v1/rewards/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reserveFlight" }),
      });
      if (!response.ok) throw Error();
      setIntent((await response.json()).id);
      setRequested(true);
    } catch {
      toast.danger("Flight not reserved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const busy = requested || saving;
  return (
    <div id="fly" className="scroll-mt-24">
      <AccountSection
        title="Fly for points"
        description={
          <>
            Watch a short ad, then fly the paper plane. Collect before it flies
            away for{" "}
            <span className="whitespace-nowrap">1–{flightCap} points</span>, or
            miss and get nothing. <FlightOdds />
          </>
        }
      >
        <AccountCard>
          <AccountRow
            title="Paper plane"
            description={
              remaining.length === 0
                ? "Each ad you watch gives one flight."
                : remaining.length === 1
                  ? "You have 1 free flight."
                  : `You have ${remaining.length} free flights.`
            }
          >
            {remaining.length > 0 ? (
              <Button className="gap-2" onPress={flyFree}>
                <ReportIcon name="play" />
                Fly for free
              </Button>
            ) : consent === "denied" ? (
              <PrivacySettingsLink
                className={buttonVariants({ variant: "secondary" })}
              >
                Review advertising consent
              </PrivacySettingsLink>
            ) : (
              <Button
                className="gap-2"
                isDisabled={busy || consent === "pending"}
                onPress={() => void start()}
              >
                {busy ? (
                  <Spinner size="sm" color="current" aria-hidden="true" />
                ) : (
                  <ReportIcon name="play" />
                )}
                {saving
                  ? "One moment…"
                  : requested
                    ? "Loading video…"
                    : "Watch an ad to fly"}
              </Button>
            )}
          </AccountRow>
        </AccountCard>
      </AccountSection>
      <RewardModal
        rewardId={rewardId}
        signedIn
        standalone
        onClose={() => {
          setRewardId(null);
          window.location.reload();
        }}
        replayLabel={
          remaining.length > 0
            ? `Fly again for free (${remaining.length} left)`
            : undefined
        }
        onReplay={() => {
          setRewardId(null);
          if (remaining.length > 0) flyFree();
          else void start();
        }}
      />
    </div>
  );
}
