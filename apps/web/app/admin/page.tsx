import Link from "next/link";
import type { Metadata } from "next";
import { Chip } from "@heroui/react/chip";
import { linkVariants } from "@heroui/styles";
import type {
  FlagReason,
  ScanProblemDetails,
  ScanProblemKind,
} from "@datadeal/database";
import { requireStaffPage } from "../../lib/moderation-auth";
import {
  AccountCard,
  AccountEmpty,
  AccountRow,
  AccountSection,
} from "../account/account-ui";
import { AdminScreen } from "./admin-screen";
import { AdminAction, CopyBrief, ReasonAction } from "./admin-actions";

export const metadata: Metadata = {
  title: "Moderation",
  robots: { index: false, follow: false },
};

const reasons: Record<FlagReason, string> = {
  score_wrong: "Score looks wrong",
  behaves_differently: "Site behaves differently",
  other: "Other",
};

const banAccountText =
  "The account and all its devices are banned. Their results stop counting, points they earned are taken back and reports they helped publish go back to re-checks.";

function ReportLink({ domain }: { domain: string }) {
  return (
    <Link
      className={linkVariants().base()}
      href={"/report/" + encodeURIComponent(domain)}
    >
      {domain}
    </Link>
  );
}

const problemKinds: Record<ScanProblemKind, string> = {
  consent_control_missed: "Banner not operated",
  consent_choice_failed: "Choice failed",
};

const choiceNames: Record<string, string> = {
  accepted: "accept all",
  rejected: "reject all",
};

/** A brief an admin can hand to an AI coding agent as is. */
function problemBrief(
  domain: string,
  kind: ScanProblemKind,
  details: ScanProblemDetails,
) {
  const choices = details.scenarios
    .map(
      (scenario) =>
        `${choiceNames[scenario] ?? scenario} (${details.outcomes[scenario]})`,
    )
    .join(", ");
  return [
    `DataDeal's scanner could not make a cookie choice on ${domain} (${details.homepage}).`,
    `Failed: ${choices}. Kind: ${kind}.`,
    details.banner
      ? `The banner it saw (frame ${details.banner.frameUrl}) says: "${details.banner.text}"\nIts buttons: ${details.banner.buttons.map((label) => `"${label}"`).join(", ")}.`
      : "It did not record a banner.",
    "Find out why, in the repository's consent detection: packages/collector/consent.ts (button names and known consent-platform selectors, shared with the browser extension) and findConsentControl in apps/worker/consent-observation.ts. control_unavailable means no button matched; inconclusive means several matched or the visit failed after the click.",
    `Fix it without matching unrelated buttons on other sites, add a test, and confirm with a real visit to ${domain}.`,
  ].join("\n\n");
}

function Empty({ title, children }: { title: string; children: string }) {
  return (
    <AccountEmpty symbol="shield" title={title}>
      {children}
    </AccountEmpty>
  );
}

export default async function ModerationQueuePage() {
  const { role, database } = await requireStaffPage();
  const [{ flags, disputes, devices, pairs }, problems] = await Promise.all([
    database.moderationQueue(),
    database.scanProblems(),
  ]);
  return (
    <AdminScreen
      title="Moderation"
      description="Reports visitors flagged, disputed re-checks, collectors that failed spot checks and accounts that confirm each other unusually often. Every action is written to the log."
      path="/admin"
      role={role}
    >
      <AccountSection
        title="Open flags"
        description="“Report a problem” flags waiting for a ruling. Upholding returns the stake with a reward; rejecting keeps it."
      >
        {flags.length ? (
          <AccountCard>
            {flags.map((flag) => (
              <AccountRow
                key={flag.id}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <ReportLink domain={flag.domain} />
                    <Chip size="sm" variant="soft">
                      {reasons[flag.reason] ?? flag.reason}
                    </Chip>
                    <Chip
                      size="sm"
                      variant="soft"
                      color={flag.openFlags > 1 ? "warning" : "default"}
                    >
                      {flag.openFlags} open flag
                      {flag.openFlags === 1 ? "" : "s"}
                    </Chip>
                  </span>
                }
                description={
                  <>
                    {flag.note && <span className="block">“{flag.note}”</span>}
                    <span className="block">
                      {flag.reporter}
                      {flag.stake
                        ? " · " + flag.stake + " points at stake"
                        : " · nothing at stake"}
                    </span>
                  </>
                }
              >
                <AdminAction
                  endpoint="flags"
                  body={{ flagId: flag.id, upheld: true }}
                  label="Uphold"
                  done="Flag upheld"
                  variant="primary"
                />
                <AdminAction
                  endpoint="flags"
                  body={{ flagId: flag.id, upheld: false }}
                  label="Reject"
                  done="Flag rejected"
                  variant="outline"
                />
              </AccountRow>
            ))}
          </AccountCard>
        ) : (
          <Empty title="No open flags">Nobody has reported a problem.</Empty>
        )}
      </AccountSection>

      <AccountSection
        title="Disputes"
        description="Reports whose re-checks disagree, that visitors flagged, or that a banned collector helped publish."
      >
        {disputes.length ? (
          <AccountCard>
            {disputes.map((dispute) => (
              <AccountRow
                key={dispute.scanId}
                title={<ReportLink domain={dispute.domain} />}
                description={
                  <>
                    <span className="block">{dispute.reason}</span>
                    <span className="block">
                      {dispute.agreeing} check
                      {dispute.agreeing === 1 ? "" : "s"} agree ·{" "}
                      {dispute.disagreeing} disagree
                    </span>
                  </>
                }
              >
                <AdminAction
                  endpoint="disputes"
                  body={{ scanId: dispute.scanId, outcome: "confirmed" }}
                  label="Confirm report"
                  done="Report confirmed"
                  variant="primary"
                />
                <AdminAction
                  endpoint="disputes"
                  body={{ scanId: dispute.scanId, outcome: "rechecking" }}
                  label="Keep re-checking"
                  done="Report stays in re-checks"
                  variant="outline"
                />
                <AdminAction
                  endpoint="rescan"
                  body={{ domain: dispute.domain }}
                  label="Rescan with worker"
                  done="Worker scan queued"
                  variant="outline"
                />
                <ReasonAction
                  endpoint="withdraw"
                  body={{ scanId: dispute.scanId }}
                  label="Withdraw report"
                  title={"Withdraw the report for " + dispute.domain + "?"}
                  description="The report comes off the site. It stays on record and the reason is written to the moderation log."
                  confirm="Withdraw report"
                  done="Report withdrawn"
                />
              </AccountRow>
            ))}
          </AccountCard>
        ) : (
          <Empty title="No disputes">Every published report is settled.</Empty>
        )}
      </AccountSection>

      <AccountSection
        title="Scan problems"
        description="Cookie banners the scanner saw but could not operate. Copy the brief into an AI coding agent to improve detection, then mark it fixed. Dismiss it when there is nothing to fix; it stays quiet for 90 days."
      >
        {problems.length ? (
          <AccountCard>
            {problems.map((problem) => (
              <AccountRow
                key={problem.id}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    <ReportLink domain={problem.domain} />
                    <Chip size="sm" variant="soft" color="warning">
                      {problemKinds[problem.kind]}
                    </Chip>
                    {problem.occurrences > 1 && (
                      <Chip size="sm" variant="soft">
                        {`${problem.occurrences} scans`}
                      </Chip>
                    )}
                  </span>
                }
                description={
                  <>
                    <span className="block">
                      {"Couldn't " +
                        problem.details.scenarios
                          .map((scenario) => choiceNames[scenario] ?? scenario)
                          .join(" or ")}
                    </span>
                    {problem.details.banner && (
                      <span className="block">
                        {"Buttons: " +
                          problem.details.banner.buttons.join(" · ")}
                      </span>
                    )}
                  </>
                }
              >
                <CopyBrief
                  brief={problemBrief(
                    problem.domain,
                    problem.kind,
                    problem.details,
                  )}
                />
                <AdminAction
                  endpoint="rescan"
                  body={{ domain: problem.domain }}
                  label="Rescan with worker"
                  done="Worker scan queued"
                  variant="outline"
                />
                <AdminAction
                  endpoint="scan-problems"
                  body={{ id: problem.id, status: "fixed" }}
                  label="Mark fixed"
                  done="Marked fixed"
                  variant="primary"
                />
                <AdminAction
                  endpoint="scan-problems"
                  body={{ id: problem.id, status: "dismissed" }}
                  label="Dismiss"
                  done="Dismissed"
                  variant="ghost"
                />
              </AccountRow>
            ))}
          </AccountCard>
        ) : (
          <Empty title="No scan problems">
            The scanner operated every cookie banner it saw.
          </Empty>
        )}
      </AccountSection>

      <AccountSection
        title="Devices with failed checks"
        description="Collector devices that disagreed with a spot check, lost trust or were banned."
      >
        {devices.length ? (
          <AccountCard>
            {devices.map((device) => (
              <AccountRow
                key={device.id}
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {device.email}
                    {device.untrusted && (
                      <Chip size="sm" variant="soft" color="warning">
                        Untrusted
                      </Chip>
                    )}
                    {device.banned && (
                      <Chip size="sm" variant="soft" color="danger">
                        Banned
                      </Chip>
                    )}
                  </span>
                }
                description={
                  device.passed +
                  " spot checks passed · " +
                  device.failed +
                  " failed"
                }
              >
                {device.untrusted && !device.banned && (
                  <AdminAction
                    endpoint="reset-trust"
                    body={{ deviceId: device.id }}
                    label="Reset trust"
                    done="Device trust reset"
                    variant="outline"
                  />
                )}
                {device.banned ? (
                  <AdminAction
                    endpoint="unban"
                    body={{ userId: device.userId }}
                    label="Lift account ban"
                    done="Ban lifted"
                    variant="outline"
                  />
                ) : (
                  <ReasonAction
                    endpoint="ban"
                    body={{ deviceId: device.id }}
                    label="Ban device"
                    title="Ban this device?"
                    description={
                      "This device of " +
                      device.email +
                      " stops receiving jobs. Its results stop counting, points it earned are taken back and reports it helped publish go back to re-checks."
                    }
                    confirm="Ban device"
                    done="Device banned"
                  />
                )}
                <ReasonAction
                  endpoint="ban"
                  body={{ userId: device.userId }}
                  label="Ban account"
                  title={"Ban " + device.email + "?"}
                  description={banAccountText}
                  confirm="Ban account"
                  done="Account banned"
                />
              </AccountRow>
            ))}
          </AccountCard>
        ) : (
          <Empty title="No failed checks">
            Every collector device passes its spot checks.
          </Empty>
        )}
      </AccountSection>

      <AccountSection
        title="Suspicious pairs"
        description="Two accounts whose uploads helped publish the same reports at least three times."
      >
        {pairs.length ? (
          <AccountCard>
            {pairs.map((pair) => (
              <AccountRow
                key={pair.first + "|" + pair.second}
                title={pair.first + " and " + pair.second}
                description={"Together on " + pair.together + " reports"}
              >
                {[pair.first, pair.second].map((email) => (
                  <ReasonAction
                    key={email}
                    endpoint="ban"
                    body={{ email }}
                    label={"Ban " + email}
                    title={"Ban " + email + "?"}
                    description={banAccountText}
                    confirm="Ban account"
                    done="Account banned"
                  />
                ))}
              </AccountRow>
            ))}
          </AccountCard>
        ) : (
          <Empty title="No suspicious pairs">
            No two accounts confirm each other unusually often.
          </Empty>
        )}
      </AccountSection>
    </AdminScreen>
  );
}
