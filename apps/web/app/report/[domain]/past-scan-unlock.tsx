"use client";

import { useState } from "react";
import { Alert, Button, Modal, Spinner, buttonVariants } from "@heroui/react";
import { ItemCard } from "@heroui-pro/react/item-card";
import { proPlansPath } from "../../../lib/checkout-return";
import { ReportIcon } from "./report-icon";

/**
 * "Get this report" for a scan in the history the reader hasn't unlocked:
 * buy that one scan with points, or Pro for every scan.
 */
export function PastScanUnlock({
  host,
  scanId,
  date,
  signedIn,
  balance,
  cost,
  latest = false,
  children,
  className,
}: {
  host: string;
  scanId: string;
  /** The scan's date as shown in the history. */
  date: string;
  signedIn: boolean;
  balance: number;
  cost: number;
  /** The newest scan of the site, which costs the full price. */
  latest?: boolean;
  /** The trigger's content; without it, a "Get this report" button. */
  children?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const enough = balance >= cost;

  async function unlock() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/rewards/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "spend",
          host,
          scanId,
          spendPoints: true,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        code?: string;
      } | null;
      if (response.ok) {
        window.location.href = `/report/${encodeURIComponent(host)}?scan=${scanId}`;
        return;
      }
      setMessage(
        body?.code === "insufficient"
          ? "Your balance is too low."
          : "This scan can't be unlocked.",
      );
    } catch {
      setMessage("Couldn't unlock it. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {children ? (
        <button
          type="button"
          aria-haspopup="dialog"
          className={className}
          onClick={() => setOpen(true)}
        >
          {children}
        </button>
      ) : (
        <Button size="sm" variant="tertiary" onPress={() => setOpen(true)}>
          <ReportIcon name="lock" />
          Get this report
        </Button>
      )}
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container size="md">
          <Modal.Dialog className="min-w-0">
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <Modal.Heading>
                The {host} report from {date}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="grid gap-3">
              <ItemCard variant="secondary" className="items-start">
                <ItemCard.Icon className="bg-accent/15 text-accent [&_svg]:size-4">
                  <ReportIcon name="bookmark" />
                </ItemCard.Icon>
                <ItemCard.Content className="grid gap-2">
                  <ItemCard.Title>Unlock this scan</ItemCard.Title>
                  <ItemCard.Description className="whitespace-normal">
                    {latest
                      ? `${cost} points. It stays in your account.`
                      : `${cost} points, half the price of the latest scan. It stays in your account.`}
                    {signedIn &&
                      ` You have ${balance.toLocaleString("en")} points.`}
                  </ItemCard.Description>
                  {!signedIn ? (
                    <a
                      href={
                        "/account?returnTo=" +
                        encodeURIComponent(`/report/${host}?scan=${scanId}`)
                      }
                      className={buttonVariants({
                        size: "sm",
                        className: "justify-self-start no-underline",
                      })}
                    >
                      Sign in to use points
                    </a>
                  ) : enough ? (
                    <Button
                      size="sm"
                      className="justify-self-start"
                      isDisabled={busy}
                      onPress={() => void unlock()}
                    >
                      {busy && (
                        <Spinner size="sm" color="current" aria-hidden="true" />
                      )}
                      Unlock for {cost} points
                    </Button>
                  ) : (
                    <a
                      href="/account/rewards"
                      className={buttonVariants({
                        size: "sm",
                        variant: "secondary",
                        className: "justify-self-start no-underline",
                      })}
                    >
                      Get more points
                    </a>
                  )}
                </ItemCard.Content>
              </ItemCard>
              <ItemCard variant="secondary" className="items-start">
                <ItemCard.Icon className="bg-accent/15 text-accent [&_svg]:size-4">
                  <ReportIcon name="calendar" />
                </ItemCard.Icon>
                <ItemCard.Content className="grid gap-2">
                  <ItemCard.Title>Get Pro</ItemCard.Title>
                  <ItemCard.Description className="whitespace-normal">
                    Every scan of every site, how scores changed and what
                    changed between scans, without ads.
                  </ItemCard.Description>
                  <a
                    href={proPlansPath}
                    className={buttonVariants({
                      size: "sm",
                      variant: "secondary",
                      className: "justify-self-start no-underline",
                    })}
                  >
                    See Pro
                  </a>
                </ItemCard.Content>
              </ItemCard>
              {message && (
                <Alert status="danger">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>{message}</Alert.Title>
                  </Alert.Content>
                </Alert>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
