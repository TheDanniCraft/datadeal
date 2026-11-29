"use client";

import { Accordion, Alert, Chip, Link } from "@heroui/react";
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

function VisitDetails({ visit }: { visit: FingerprintingVisit }) {
  if (!fingerprintingObserved(visit))
    return (
      <p className="my-0! text-sm text-muted">
        No typical fingerprinting pattern and no fingerprinting service were
        seen in this visit.
      </p>
    );
  return (
    <div className="grid gap-3 text-sm">
      {visit.techniques.length > 0 && (
        <ul className="m-0! grid list-none gap-2 p-0!">
          {visit.techniques.map((row) => (
            <li key={row.technique} className="grid gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <Chip
                  size="sm"
                  variant="soft"
                  color={
                    strongFingerprintTechniques.has(row.technique)
                      ? "warning"
                      : "default"
                  }
                >
                  <Chip.Label>
                    {fingerprintTechniqueLabel[row.technique]}
                  </Chip.Label>
                </Chip>
                <span className="text-xs text-muted">
                  {timing(visit, row.firstSeen)} · {row.calls}{" "}
                  {row.calls === 1 ? "call" : "calls"}
                </span>
              </span>
              <span className="text-xs">
                {fingerprintTechniqueGuide[row.technique].explanation}{" "}
                <SourceLink
                  {...fingerprintTechniqueGuide[row.technique].source}
                />
              </span>
              <span className="text-xs text-muted wrap-anywhere">
                {row.scripts.length
                  ? "By " + row.scripts.map(scriptName).join(", ")
                  : "By code without a script address"}
                {row.scripts.length > 0 &&
                  row.unattributed &&
                  " and code without a script address"}
              </span>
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
                  {fingerprintVendorLabel[row.vendor]} ({row.domain},{" "}
                  {timing(visit, row.firstSeen)})
                </Chip.Label>
              </Chip>
            ))}
          </span>
        </div>
      )}
      <a
        className="inline-link justify-self-start text-xs"
        href={"#evidence-" + visit.evidenceId}
        aria-haspopup="dialog"
      >
        Visit evidence
      </a>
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
      <h2 id="fingerprinting-title" className="m-0! text-xl! font-semibold!">
        Browser fingerprinting
      </h2>
      {headline ? (
        <Alert status="warning">
          <Alert.Indicator />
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
        <Alert status="success">
          <Alert.Indicator />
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
        <Accordion className="w-full" variant="surface">
          {visits.map((visit) => (
            <Accordion.Item key={visit.evidenceId} id={visit.evidenceId}>
              <Accordion.Heading>
                <Accordion.Trigger className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left sm:px-5">
                  <span className="grid min-w-0 gap-0.5">
                    <span className="font-medium">
                      {scenarioLabel[visit.scenario]}
                    </span>
                    <span className="text-xs text-muted">
                      {fingerprintingObserved(visit)
                        ? [
                            visit.techniques.length &&
                              `${visit.techniques.length} ${visit.techniques.length === 1 ? "technique" : "techniques"}`,
                            visit.vendors.length &&
                              `${visit.vendors.length} ${visit.vendors.length === 1 ? "service" : "services"}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Nothing observed"}
                    </span>
                  </span>
                  <Accordion.Indicator className="shrink-0" />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body className="px-4 sm:px-5">
                  <VisitDetails visit={visit} />
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      )}
    </section>
  );
}
