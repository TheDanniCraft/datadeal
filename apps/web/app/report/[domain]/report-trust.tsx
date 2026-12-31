"use client";

import {
  Alert,
  Button,
  Chip,
  Modal,
  Radio,
  RadioGroup,
  Spinner,
  TextArea,
  buttonVariants,
} from "@heroui/react";
import Link from "next/link";
import { useState } from "react";
import { ReportIcon } from "./report-icon";
import { linkVariants } from "@heroui/styles";

const reasons = [
  ["score_wrong", "The score or findings look wrong"],
  ["behaves_differently", "The site behaves differently for me"],
  ["other", "Something else"],
] as const;

/**
 * How a report was checked: visitors' browsers that agreed through check runs
 * raise confidence, and a report measured only in visitors' browsers says so.
 */
export function ReportTrust({
  host,
  communityChecks,
  visitorOnly,
  ownBrowser,
}: {
  host: string;
  communityChecks: number;
  visitorOnly: boolean;
  /** DataDeal measured it in a regular browser, not with its scanner. */
  ownBrowser?: boolean;
}) {
  if (!visitorOnly && !ownBrowser && communityChecks === 0) return null;
  return (
    <section
      aria-label="How this report was checked"
      className="mt-8 grid justify-items-start gap-3"
    >
      {visitorOnly && (
        <Alert status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Measured in visitors&apos; browsers</Alert.Title>
            <Alert.Description>
              {host} turns DataDeal&apos;s own scanner away, so this report
              comes from independent visitors&apos; browsers that agreed with
              each other. Reports like this can&apos;t reach the top grade.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {ownBrowser && (
        <Alert status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Measured in a regular browser</Alert.Title>
            <Alert.Description>
              {host} turns DataDeal&apos;s own scanner away, so we measured it
              in a regular Chrome window with DataDeal&apos;s browser extension.
              It covers the homepage and up to three privacy pages.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {communityChecks > 0 && (
        <Chip color="success" variant="soft" size="sm">
          {`Confirmed by ${communityChecks} visitor${communityChecks === 1 ? "'s browser" : "s' browsers"}`}
        </Chip>
      )}
    </section>
  );
}

/** The "Report" action next to Rescan and Compare, and its dialog. */
export function ReportProblem({
  scanId,
  host,
  signedIn,
  stake,
}: {
  scanId: string;
  host: string;
  signedIn: boolean;
  /** Points held while a moderator looks at the report (0 without points). */
  stake: number;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>("score_wrong");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<
    | { kind: "sent"; stake: number }
    | { kind: "duplicate" }
    | { kind: "points" }
    | { kind: "sign_in" }
    | { kind: "error" }
  >();

  async function send() {
    setBusy(true);
    const response = await fetch(`/api/v1/reports/${scanId}/flags`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, note: note.trim() || undefined }),
    }).catch(() => null);
    const body = (await response?.json().catch(() => null)) as {
      status?: string;
      stake?: number;
    } | null;
    setResult(
      body?.status === "flagged"
        ? { kind: "sent", stake: body.stake ?? 0 }
        : body?.status === "duplicate"
          ? { kind: "duplicate" }
          : body?.status === "insufficient"
            ? { kind: "points" }
            : response?.status === 401
              ? { kind: "sign_in" }
              : { kind: "error" },
    );
    setBusy(false);
  }

  const noteRequired = reason === "other";
  const label = <ReportIcon name="flag" />;

  return (
    <>
      <Button
        isIconOnly
        size="sm"
        variant="danger-soft"
        className="[&_svg]:size-4"
        aria-label={"Report a problem with the " + host + " report"}
        onPress={() => {
          setResult(undefined);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Modal.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Modal.Container size="md">
          <Modal.Dialog className="min-w-0">
            <Modal.CloseTrigger aria-label="Close" />
            <Modal.Header>
              <Modal.Heading>Report a problem with this report</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="grid gap-4 text-sm">
              {result?.kind === "sent" ? (
                <Alert status="success">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>
                      Thanks, a moderator will look at it
                    </Alert.Title>
                    <Alert.Description>
                      {result.stake > 0
                        ? `We hold ${result.stake} points until then. If the report turns out wrong, you get them back plus ${stake} points.`
                        : "Other visitors' browsers will re-check the site as well."}
                    </Alert.Description>
                  </Alert.Content>
                </Alert>
              ) : !signedIn ? (
                <Alert status="accent">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>Sign in to report a problem</Alert.Title>
                    <Alert.Description>
                      {stake > 0
                        ? `A report holds ${stake} points until a moderator decides. You get them back with a reward if you're right.`
                        : "Reports are tied to an account so they can't be sent in bulk."}
                    </Alert.Description>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a
                        href={
                          "/account?returnTo=" +
                          encodeURIComponent("/report/" + host)
                        }
                        className={buttonVariants({
                          size: "sm",
                          className: "no-underline",
                        })}
                      >
                        Sign in
                      </a>
                      <Link
                        href="/reporting"
                        className={buttonVariants({
                          size: "sm",
                          variant: "tertiary",
                          className: "no-underline",
                        })}
                      >
                        How reporting works
                      </Link>
                    </div>
                  </Alert.Content>
                </Alert>
              ) : (
                <>
                  <RadioGroup
                    aria-label="What is wrong"
                    value={reason}
                    onChange={setReason}
                  >
                    {reasons.map(([value, text]) => (
                      <Radio key={value} value={value}>
                        <Radio.Content>
                          <Radio.Control>
                            <Radio.Indicator />
                          </Radio.Control>
                          {text}
                        </Radio.Content>
                      </Radio>
                    ))}
                  </RadioGroup>
                  <TextArea
                    aria-label="What you noticed"
                    placeholder={
                      noteRequired
                        ? "What you noticed"
                        : "What you noticed (optional)"
                    }
                    required={noteRequired}
                    maxLength={1000}
                    rows={4}
                    fullWidth
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                  <p className="text-muted">
                    {stake > 0
                      ? `Reporting holds ${stake} points until a moderator decides. `
                      : ""}
                    <Link className={linkVariants().base()} href="/reporting">
                      How reporting works
                    </Link>
                  </p>
                  {result && (
                    <Alert
                      status={
                        result.kind === "duplicate" ? "warning" : "danger"
                      }
                    >
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Title>
                          {result.kind === "duplicate"
                            ? "You already reported this report."
                            : result.kind === "points"
                              ? `You need ${stake} points to report. Earn or buy them on the Points page.`
                              : result.kind === "sign_in"
                                ? "Sign in to report this one."
                                : "Couldn't send it. Try again in a moment."}
                        </Alert.Title>
                      </Alert.Content>
                    </Alert>
                  )}
                  <Button
                    className="gap-2 justify-self-start"
                    variant="danger"
                    isDisabled={busy || (noteRequired && !note.trim())}
                    onPress={() => void send()}
                  >
                    {busy && (
                      <Spinner size="sm" color="current" aria-hidden="true" />
                    )}
                    Send report
                  </Button>
                </>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
