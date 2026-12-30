"use client";
import { useTcfConsent } from "../../../lib/ads/use-tcf-consent";
import { PrivacySettingsLink } from "../../../lib/ads/privacy-settings";
import {
  Alert,
  Button,
  Card,
  Modal,
  Separator,
  Spinner,
  buttonVariants,
  toast,
} from "@heroui/react";
import { ReportIcon } from "./report-icon";
import { ItemCard } from "@heroui-pro/react/item-card";
import { useCallback, useState } from "react";
import { RewardModal } from "../../rewards/reward-modal";
import { useRewardedAd } from "../../../lib/ads/rewarded-ad";
import { settleReward } from "../../../lib/ads/settle-reward";
import { FlightOdds } from "../../rewards/flight-odds";
import {
  defaultReportPointCost,
  flightCap,
} from "@datadeal/contracts/paper-plane";
import { linkVariants } from "@heroui/styles";
function AdOffer({
  adUnit,
  host,
  scanId,
  game,
  signedIn,
  label = "Watch an ad to unlock",
}: {
  adUnit: string;
  host: string;
  scanId: string;
  game: boolean;
  signedIn: boolean;
  label?: string;
}) {
  const [choice, setChoice] = useState<"unlock" | "choice" | "flight">(
    "unlock",
  );
  const [chooserOpen, setChooserOpen] = useState(false);
  const [intent, setIntent] = useState("");
  const [requested, setRequested] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [retryId, setRetryId] = useState<string>();
  const [rewardId, setRewardId] = useState<string | null>(null);
  const saveReward = useCallback(
    async (completionId: string) => {
      setRetryId(undefined);
      setSaving(true);
      setRequested(false);
      try {
        const reward = await settleReward(adUnit, {
          id: completionId,
          host,
          scanId,
        });
        if (reward === "unlocked") window.location.reload();
        else {
          setSaving(false);
          setRewardId(reward.id);
        }
      } catch {
        setSaving(false);
        setRetryId(completionId);
        toast.danger("Reward not saved. Try again.");
      }
    },
    [adUnit, host, scanId],
  );
  useRewardedAd(adUnit, requested, {
    offerId: intent,
    onOpen: () => {},
    onGranted: () => void saveReward(intent || crypto.randomUUID()),
    onStop: (_message, noInventory) => {
      setUnavailable(noInventory);
      setRequested(false);
    },
  });
  const start = async (offer: "unlock" | "choice" | "flight") => {
    setChooserOpen(false);
    setChoice(offer);
    if (game) {
      setSaving(true);
      try {
        const response = await fetch("/api/v1/rewards/offers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reserve", offer, host, scanId }),
        });
        if (!response.ok) throw Error();
        setIntent((await response.json()).id);
      } catch {
        toast.danger("Reward not reserved. Try again.");
        return;
      } finally {
        setSaving(false);
      }
    }
    setRequested(true);
  };
  const returnTo = "/report/" + encodeURIComponent(host);
  return (
    <>
      {!unavailable && (
        <Button
          variant="secondary"
          size="sm"
          className="min-h-11 w-full gap-2"
          isDisabled={requested || saving}
          onPress={() =>
            retryId ? void saveReward(retryId) : setChooserOpen(true)
          }
        >
          {requested || saving ? (
            <Spinner size="sm" color="current" aria-hidden="true" />
          ) : (
            <ReportIcon name="play" />
          )}
          {saving
            ? "Saving reward…"
            : requested
              ? "Loading video…"
              : retryId
                ? choice === "unlock"
                  ? "Retry unlock"
                  : "Retry reward"
                : label}
        </Button>
      )}
      <RewardModal
        rewardId={rewardId}
        signedIn={signedIn}
        onClose={() => setRewardId(null)}
        onReplay={
          signedIn && game
            ? () => {
                setRewardId(null);
                void start("flight");
              }
            : undefined
        }
      />
      <Modal.Backdrop isOpen={chooserOpen} onOpenChange={setChooserOpen}>
        <Modal.Container size="lg">
          <Modal.Dialog className="min-w-0">
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <Modal.Heading>Unlock the full report for {host}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              {signedIn ? (
                <div className="grid gap-4">
                  <p className="text-sm leading-relaxed text-muted">
                    Watch one short ad. Afterwards you pick one of these:
                  </p>
                  <ul className="grid list-none gap-2 p-0 sm:grid-cols-2">
                    {(
                      [
                        [
                          "bookmark",
                          "Keep this report",
                          "This scan stays in your account for good. A newer scan of the site needs a new unlock.",
                        ],
                        [
                          "plane",
                          "Fly the paper plane",
                          `Collect it before it flies away for 1–${flightCap} points, or miss and get nothing. Points unlock any report later.`,
                        ],
                      ] as const
                    ).map(([icon, title, text]) => (
                      <li key={title} className="min-w-0">
                        <ItemCard
                          variant="secondary"
                          className="h-full items-start"
                        >
                          <ItemCard.Icon className="bg-accent/15 text-accent [&_svg]:size-4">
                            <ReportIcon name={icon} />
                          </ItemCard.Icon>
                          <ItemCard.Content>
                            <ItemCard.Title>{title}</ItemCard.Title>
                            <ItemCard.Description className="whitespace-normal">
                              {text}
                            </ItemCard.Description>
                          </ItemCard.Content>
                        </ItemCard>
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm leading-relaxed text-muted">
                    <FlightOdds />
                  </p>
                  <Button
                    className="min-h-11"
                    onPress={() => void start(game ? "choice" : "unlock")}
                  >
                    <ReportIcon name="play" /> Watch the ad
                  </Button>
                </div>
              ) : (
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
                        Watch one ad and open this report in this browser for 24
                        hours, including new scans in that time. No account
                        needed.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      className="min-h-11 w-full"
                      onPress={() => void start("unlock")}
                    >
                      <ReportIcon name="play" /> Watch as guest
                    </Button>
                  </Card>
                  <Card className="grid content-between gap-4">
                    <div>
                      <h3 className="text-base font-semibold">
                        Sign in to keep it
                      </h3>
                      <p className="mt-1 mb-0 text-sm leading-relaxed text-muted">
                        Save this version of the report to your account for
                        good. After the ad you can instead fly the paper plane
                        for points.
                      </p>
                    </div>
                    <a
                      className={buttonVariants({
                        className: "min-h-11 w-full",
                      })}
                      href={"/account?returnTo=" + encodeURIComponent(returnTo)}
                    >
                      Sign in with email
                    </a>
                  </Card>
                </div>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
export function ReportUnlock({
  host,
  scanId,
  game = false,
  adUnit = null,
  signedIn = false,
  pointBalance = 0,
}: {
  host: string;
  scanId: string;
  /** Points are on: spend them, or fly the paper plane after an ad. */
  game?: boolean;
  /** The rewarded ad unit to offer, if there is one. */
  adUnit?: string | null;
  signedIn?: boolean;
  pointBalance?: number;
}) {
  const consent = useTcfConsent();
  const [spendMessage, setSpendMessage] = useState("");
  const [spending, setSpending] = useState(false);
  const points = game && signedIn;
  const canSpend = points && pointBalance >= defaultReportPointCost;
  if (!adUnit && !points) return null;
  const adsReady = consent === "allowed";

  const spend = async () => {
    setSpending(true);
    setSpendMessage("");
    try {
      const res = await fetch("/api/v1/rewards/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "spend",
          host,
          scanId,
          spendPoints: true,
        }),
      });
      const body = await res.json();
      if (res.ok) {
        window.location.reload();
        return;
      }
      setSpendMessage(
        body.code === "insufficient"
          ? "Your balance is too low."
          : "This scan is unavailable.",
      );
    } catch {
      setSpendMessage("Could not confirm the unlock. Try again.");
    } finally {
      setSpending(false);
    }
  };

  const description = canSpend
    ? `You have ${pointBalance.toLocaleString("en")} points. Unlock this scan for ${defaultReportPointCost} and keep it in your account${adUnit ? ", no ad needed" : ""}.`
    : !adUnit
      ? `Unlock this scan for ${defaultReportPointCost} points and keep it in your account.`
      : consent === "denied"
        ? "Allow ads in Privacy settings to watch a short ad for 24-hour access."
        : "Watch a short ad for 24-hour access, including rescans.";

  return (
    <div className="min-w-0">
      <Separator />
      <div className="grid min-w-0 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6 sm:gap-y-0 sm:px-8">
        <div className="min-w-0 self-center sm:col-start-1 sm:row-span-2">
          <h3 className="text-base font-semibold">One-domain access</h3>
          <p className="mt-1 mb-0 max-w-prose text-sm leading-relaxed text-muted">
            {description}
          </p>
          {points && !canSpend && (
            <p className="mt-1 mb-0 text-xs text-muted">
              You have {pointBalance.toLocaleString("en")} of the{" "}
              {defaultReportPointCost} points that unlock a scan
              {adUnit ? " without an ad" : ""}.{" "}
              <a className={linkVariants().base()} href="/account/rewards">
                {adUnit ? "My points" : "Get points"}
              </a>
            </p>
          )}
        </div>
        <div className="grid min-w-0 gap-2 sm:col-start-2 sm:row-start-1 sm:w-60 sm:self-center [&>button]:w-full">
          {canSpend && (
            <Button
              size="sm"
              className="min-h-11 w-full gap-2 sm:w-auto"
              isDisabled={spending}
              onPress={() => void spend()}
            >
              {spending && (
                <Spinner size="sm" color="current" aria-hidden="true" />
              )}
              Unlock for {defaultReportPointCost} points
            </Button>
          )}
          {adUnit &&
            (adsReady ? (
              <AdOffer
                adUnit={adUnit}
                game={game}
                signedIn={signedIn}
                host={host}
                scanId={scanId}
                label={canSpend ? "Watch an ad instead" : undefined}
              />
            ) : (
              !canSpend &&
              consent === "denied" && (
                <PrivacySettingsLink
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                    className: "min-h-11 w-full sm:w-auto",
                  })}
                >
                  Review advertising consent
                </PrivacySettingsLink>
              )
            ))}
        </div>
        {spendMessage && (
          <Alert status="default" className="sm:col-span-2">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{spendMessage}</Alert.Title>
            </Alert.Content>
          </Alert>
        )}
      </div>
    </div>
  );
}
