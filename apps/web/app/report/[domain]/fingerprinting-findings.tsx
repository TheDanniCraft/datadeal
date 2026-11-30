"use client";

import { Alert, Card, Chip, Link, Popover } from "@heroui/react";
import {
  fingerprintTechniqueLabel,
  fingerprintVendorLabel,
  fingerprintingObserved,
  scenarioLabel,
  strongFingerprintTechniques,
  type ScanReport,
} from "@datadeal/contracts";
import {
  fingerprintTechniqueGuide,
  fingerprintingHeadline,
  fingerprintingSource,
  fingerprintingVisits,
  scriptName,
  type FingerprintingVisit,
} from "../../../lib/fingerprinting";

const timing = (visit: FingerprintingVisit, firstSeen: string) =>
  visit.scenario === "default" || firstSeen === "before_choice"
    ? "before the choice"
    : "after the choice";

/** A reputable page about a technique, opened in a new tab. */
function SourceLink({ label, href }: { label: string; href: string }) {
  return (
    <Link
      className="text-xs"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
      <Link.Icon />
    </Link>
  );
}

/** Visits with the same techniques and services, shown once. */
function sameVisits(visits: FingerprintingVisit[]) {
  const groups = new Map<string, FingerprintingVisit[]>();
  for (const visit of visits) {
    const key = JSON.stringify([
      visit.techniques.map((t) => t.technique),
      visit.vendors.map((v) => v.vendor),
    ]);
    groups.set(key, [...(groups.get(key) ?? []), visit]);
  }
  return [...groups.values()];
}

/** A technique tile; pressing it explains what the technique does. */
function Technique({
  row,
  visit,
}: {
  row: FingerprintingVisit["techniques"][number];
  visit: FingerprintingVisit;
}) {
  const guide = fingerprintTechniqueGuide[row.technique];
  const strong = strongFingerprintTechniques.has(row.technique);
  return (
    <Popover>
      <Popover.Trigger
        aria-label={`${fingerprintTechniqueLabel[row.technique]}: what it does`}
        className={
          "flex w-full min-w-0 cursor-pointer items-baseline justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-sm transition-colors focus-visible:outline-2 focus-visible:outline-focus " +
          (strong
            ? "bg-warning/12 hover:bg-warning/20"
            : "bg-default/50 hover:bg-default")
        }
      >
        <span className="min-w-0 truncate">
          {fingerprintTechniqueLabel[row.technique]}
        </span>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {row.calls}×
        </span>
      </Popover.Trigger>
      <Popover.Content className="max-w-80">
        <Popover.Dialog className="grid gap-2">
          <Popover.Arrow />
          <Popover.Heading className="text-sm font-semibold">
            {fingerprintTechniqueLabel[row.technique]}
          </Popover.Heading>
          <p className="text-sm">{guide.explanation}</p>
          <p className="text-xs text-muted wrap-anywhere">
            {row.calls} {row.calls === 1 ? "call" : "calls"},{" "}
            {timing(visit, row.firstSeen)}
            {row.scripts.length > 0 &&
              " · by " + row.scripts.map(scriptName).join(", ")}
          </p>
          <SourceLink {...guide.source} />
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

function VisitDetails({ visits }: { visits: FingerprintingVisit[] }) {
  const [visit] = visits;
  const when = new Intl.ListFormat("en").format(
    visits.map((v) => scenarioLabel[v.scenario].toLowerCase()),
  );
  if (!fingerprintingObserved(visit))
    return <p className="text-sm text-muted">Nothing seen {when}.</p>;
  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <p className="text-xs text-muted">
        Seen {when}. Press a technique to see how it works.
      </p>
      {visit.techniques.length > 0 && (
        <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5 p-0">
          {visit.techniques.map((row) => (
            <li key={row.technique} className="min-w-0">
              <Technique row={row} visit={visit} />
            </li>
          ))}
        </ul>
      )}
      {visit.vendors.length > 0 && (
        <div className="grid gap-1">
          <span className="text-xs text-muted">
            Device-recognition and bot-detection services contacted
          </span>
          <span className="flex flex-wrap gap-2">
            {visit.vendors.map((row) => (
              <Chip key={row.vendor} size="sm" variant="soft">
                <Chip.Label>
                  {fingerprintVendorLabel[row.vendor]} · {row.domain}
                </Chip.Label>
              </Chip>
            ))}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Fingerprinting seen in the homepage visits: which techniques, by which
 * scripts, and whether they ran before the cookie choice.
 */
export function FingerprintingFindings({
  report,
}: {
  report?: Pick<ScanReport, "id" | "evidence">;
}) {
  const visits = fingerprintingVisits(report?.evidence, report?.id);
  if (!visits.length) return null;
  const headline = fingerprintingHeadline(visits);
  return (
    <section className="mt-8 grid gap-3" aria-labelledby="fingerprinting-title">
      <h2 id="fingerprinting-title" className="text-xl font-semibold">
        Browser fingerprinting
      </h2>
      {headline ? (
        <Alert status="warning" className="items-start">
          <Alert.Indicator className="mt-0.5" />
          <Alert.Content>
            <Alert.Title>{headline}</Alert.Title>
            <Alert.Description>
              Fingerprinting recognizes a browser from its device and settings
              instead of cookies, so rejecting cookies does not stop it.{" "}
              <SourceLink {...fingerprintingSource} />
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : (
        <Alert status="success" className="items-start">
          <Alert.Indicator className="mt-0.5" />
          <Alert.Content>
            <Alert.Title>No fingerprinting observed</Alert.Title>
            <Alert.Description>
              The scan watched the browser features fingerprinting scripts use
              and saw no typical fingerprinting pattern on the homepage.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {headline && (
        <Card className="grid gap-5 p-4 sm:p-5">
          {sameVisits(visits).map((group) => (
            <VisitDetails key={group[0].evidenceId} visits={group} />
          ))}
        </Card>
      )}
    </section>
  );
}
