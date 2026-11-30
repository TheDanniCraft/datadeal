"use client";

import type { ReactNode } from "react";
import { Card, Chip, Disclosure, Popover, Table } from "@heroui/react";
import type { ScanReport } from "@datadeal/contracts";
import { inspectionSummary } from "../../../lib/browser-summary";
import { ReportIcon } from "./report-icon";

type Evidence = ScanReport["evidence"][number];
type Observation = NonNullable<Evidence["observation"]>;
type Of<T extends Observation["type"]> = Extract<Observation, { type: T }>;
type Visit = Of<"browser_consent_counts">;

const scenarioOrder = ["default", "rejected", "accepted"] as const;

type RequestRecord = Evidence & { observation: Of<"browser_request_fields"> };
type Field = Of<"browser_request_fields">["fieldCategories"][number];

/** Short names for the data fields found in a request. */
const fieldNames: Record<Field, string> = {
  page_url: "page address",
  referrer_url: "previous page",
  site_domain: "site name",
  event_name: "event",
  campaign: "campaign",
  identifier: "visitor ID",
  advertising_id: "advertising ID",
  email: "email field",
  email_value: "email",
  email_address_value: "email address",
  phone: "phone",
  screen_size: "screen size",
  language: "language",
  custom_properties: "custom data",
};
/** Fields that identify or follow a person; shown in warning colour. */
const personal = new Set<Field>([
  "identifier",
  "advertising_id",
  "email_value",
  "email_address_value",
  "phone",
]);

const belongsTo = (target: string, domain: string) =>
  target === domain || target.endsWith("." + domain);

type Activity = NonNullable<Visit["domainActivity"]>[number];

/**
 * What one visit sent to one domain: the number of requests and, when a
 * request carried data we recognise, what it was.
 */
function SentCell({
  records,
  contacted,
  activity,
}: {
  records: RequestRecord[];
  contacted: boolean;
  activity?: Activity;
}) {
  if (!contacted && !records.length)
    return (
      <span className="text-muted">
        –<span className="sr-only"> not contacted</span>
      </span>
    );
  const fields = [
    ...new Set(records.flatMap((r) => r.observation.fieldCategories)),
  ];
  const sensitive = fields.some((f) => personal.has(f));
  return (
    <span className="inline-grid justify-items-end leading-tight">
      <span className="tabular-nums">
        {activity ? activity.requests : "●"}
        <span className="sr-only">{activity ? " requests" : " contacted"}</span>
      </span>
      {fields.length > 0 && (
        <span
          className={
            "text-[.7rem] " + (sensitive ? "text-warning" : "text-muted")
          }
        >
          {fields
            .slice(0, 2)
            .map((f) => fieldNames[f])
            .join(", ") + (fields.length > 2 ? ` +${fields.length - 2}` : "")}
        </span>
      )}
    </span>
  );
}

/** A domain row's name: opens what each visit sent to it. */
function DomainDetails({
  domain,
  ordered,
  records,
}: {
  domain: string;
  ordered: Evidence[];
  records: RequestRecord[];
}) {
  const mine = records.filter((r) =>
    belongsTo(r.observation.targetDomain, domain),
  );
  const seen = ordered.filter((visit) =>
    (visit.observation as Visit).externalDomains.includes(domain),
  );
  if (!seen.length) return <>{domain}</>;
  return (
    <Popover>
      <Popover.Trigger className="cursor-pointer text-start font-mono text-xs text-foreground underline decoration-dotted underline-offset-4">
        {domain}
      </Popover.Trigger>
      <Popover.Content className="max-w-sm">
        <Popover.Dialog className="grid gap-3 p-3">
          <Popover.Heading className="m-0 font-mono text-sm font-semibold">
            {domain}
          </Popover.Heading>
          {seen.map((visit) => {
            const observation = visit.observation as Visit;
            const rows = mine.filter(
              (r) => r.consentScenario === visit.consentScenario,
            );
            const activity = observation.domainActivity?.find(
              (a) => a.domain === domain,
            );
            const answered = observation.responseDomains?.includes(domain);
            return (
              <div key={visit.id} className="grid gap-1">
                <p className="text-xs font-semibold">
                  {scenarioHeading[visit.consentScenario!]}
                </p>
                <p className="text-xs text-muted">
                  {activity
                    ? `${activity.requests} ${activity.requests === 1 ? "request" : "requests"}` +
                      (visit.consentScenario !== "default" &&
                      activity.beforeChoice > 0
                        ? `, ${activity.beforeChoice} before the choice`
                        : "")
                    : "Contacted"}
                  {answered === true && " · it answered"}
                  {answered === false && " · no answer recorded"}
                  {rows.length === 0 && " · no data fields we recognise"}
                </p>
                {rows.length > 0 && (
                  <ul className="grid list-none gap-1 p-0">
                    {rows.map((r) => (
                      <li key={r.id} className="text-xs text-muted">
                        <a
                          href={"#evidence-" + r.id}
                          aria-haspopup="dialog"
                          className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current"
                        >
                          {r.observation.method} {r.observation.targetDomain}
                        </a>
                        {r.observation.fieldCategories.length > 0 &&
                          " · " +
                            r.observation.fieldCategories
                              .map((f) => fieldNames[f])
                              .join(", ")}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

const scenarioHeading = {
  default: "Before a choice",
  rejected: "After rejecting",
  accepted: "After accepting",
} as const;

/** Column labels that fit three columns on a phone. */
const scenarioShort = {
  default: "Before",
  rejected: "Rejected",
  accepted: "Accepted",
} as const;

const countryName = new Intl.DisplayNames(["en"], { type: "region" });
const country = (code?: string) => {
  if (!code) return undefined;
  try {
    return countryName.of(code);
  } catch {
    return code;
  }
};

function readTitle(url?: string) {
  if (!url) return "Page";
  const { hostname, pathname } = new URL(url);
  return hostname.replace(/^www\./, "") + (pathname === "/" ? "" : pathname);
}

/** Title, date and source link around one piece of evidence. */
function EvidenceItem({
  source,
  title,
  icon,
  children,
}: {
  source: Evidence;
  title: ReactNode;
  icon: Parameters<typeof ReportIcon>[0]["name"];
  children?: ReactNode;
}) {
  return (
    <li
      id={"evidence-" + source.id}
      className="grid scroll-mt-24 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 p-4 target:bg-accent/10 sm:px-5"
    >
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-8 place-items-center rounded-full bg-default text-muted [&_svg]:size-4"
      >
        <ReportIcon name={icon} />
      </span>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h4 className="min-w-0 text-sm font-semibold wrap-anywhere">
            {title}
          </h4>
          <span className="text-xs text-muted">
            <time dateTime={source.retrievedAt}>
              {source.retrievedAt.slice(0, 10)}
            </time>
            {source.url && (
              <>
                {" · "}
                <a
                  className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Source
                </a>
              </>
            )}
          </span>
        </div>
        {children}
      </div>
    </li>
  );
}

/** The recorded text, kept out of the way in a quiet, scrollable block. */
function Record({
  text,
  label = "Recorded text",
}: {
  text: string;
  label?: string;
}) {
  return (
    <Disclosure>
      <Disclosure.Heading>
        <Disclosure.Trigger className="inline-flex min-h-9 items-center gap-1.5 text-xs text-muted hover:text-foreground">
          {label}
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body>
          <blockquote className="max-h-60 overflow-auto rounded-lg border-s-2 border-separator bg-default/40 px-3 py-2 text-xs leading-relaxed text-muted whitespace-pre-line">
            {text}
          </blockquote>
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}

/** A short quote: two lines, the rest behind "Recorded text". */
function Quote({ text }: { text: string }) {
  return (
    <>
      <p className="line-clamp-2 text-sm leading-relaxed text-muted">{text}</p>
      {text.length > 160 && <Record text={text} />}
    </>
  );
}

function Chips({ items, label }: { items: string[]; label: string }) {
  return (
    <ul aria-label={label} className="flex list-none flex-wrap gap-1.5 p-0">
      {items.map((item) => (
        <li key={item}>
          <Chip size="sm" variant="soft">
            <Chip.Label className="font-mono">{item}</Chip.Label>
          </Chip>
        </li>
      ))}
    </ul>
  );
}

function Group({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid min-w-0 gap-2">
      <div>
        <h3 className="text-base font-semibold">{title}</h3>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** The three homepage visits side by side, figures and domains as a matrix. */
function VisitComparison({
  visits,
  records,
}: {
  visits: Evidence[];
  records: RequestRecord[];
}) {
  const ordered = scenarioOrder.flatMap((scenario) =>
    visits.filter((v) => v.consentScenario === scenario),
  );
  if (!ordered.length) return null;
  const data = ordered.map((source) => source.observation as Visit);
  const figures: [string, (v: Visit) => ReactNode][] = [
    ["Requests", (v) => v.requests],
    ["Cookies at the end", (v) => v.cookies],
    ["Local storage", (v) => v.storage?.localEntries ?? "—"],
    ["Session storage", (v) => v.storage?.sessionEntries ?? "—"],
    ["Outside domains", (v) => v.externalDomains.length],
  ];
  const domains = [...new Set(data.flatMap((v) => v.externalDomains))].sort();
  return (
    <Card className="gap-0 p-0">
      <Table className="min-w-0">
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Homepage visits compared"
            className="w-full text-sm"
          >
            <Table.Header>
              <Table.Column isRowHeader>
                <span className="sm:hidden">Visit</span>
                <span className="max-sm:hidden">Homepage visit</span>
              </Table.Column>
              {ordered.map((source) => (
                <Table.Column key={source.id} className="text-end">
                  <span id={"evidence-" + source.id} className="scroll-mt-24">
                    <span className="sm:hidden">
                      {scenarioShort[source.consentScenario!]}
                    </span>
                    <span className="max-sm:hidden">
                      {scenarioHeading[source.consentScenario!]}
                    </span>
                  </span>
                </Table.Column>
              ))}
            </Table.Header>
            <Table.Body>
              {figures.map(([label, value]) => (
                <Table.Row id={label} key={label}>
                  <Table.Cell>{label}</Table.Cell>
                  {data.map((visit, index) => (
                    <Table.Cell key={index} className="text-end tabular-nums">
                      {value(visit)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
              {domains.map((domain) => (
                <Table.Row id={"d-" + domain} key={domain}>
                  <Table.Cell className="ps-6 font-mono text-xs text-muted">
                    <DomainDetails
                      domain={domain}
                      ordered={ordered}
                      records={records}
                    />
                  </Table.Cell>
                  {data.map((visit, index) => (
                    <Table.Cell key={index} className="text-end">
                      <SentCell
                        contacted={visit.externalDomains.includes(domain)}
                        activity={visit.domainActivity?.find(
                          (a) => a.domain === domain,
                        )}
                        records={records.filter(
                          (r) =>
                            r.consentScenario ===
                              ordered[index].consentScenario &&
                            belongsTo(r.observation.targetDomain, domain),
                        )}
                      />
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      <div className="grid gap-3 border-t border-separator px-4 py-3 sm:px-5">
        {domains.length > 0 && (
          <dl
            aria-label="How to read the domains"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted"
          >
            {(
              [
                ["12", "requests sent", "text-foreground tabular-nums"],
                ["visitor ID", "data that identifies you", "text-warning"],
                ["–", "no contact", "text-muted"],
              ] as const
            ).map(([sample, meaning, tone]) => (
              <div key={meaning} className="flex items-center gap-2">
                <dt>
                  <Chip size="sm" variant="soft" className={tone}>
                    <Chip.Label>{sample}</Chip.Label>
                  </Chip>
                </dt>
                <dd>{meaning}</dd>
              </div>
            ))}
            <div className="text-xs text-muted">
              Press a domain for details.
            </div>
          </dl>
        )}
        {data[0].requestInspection && (
          <p className="text-xs text-muted">
            {inspectionSummary(data[0].requestInspection)}
          </p>
        )}
        {ordered.map((source) => (
          <Record
            key={source.id}
            text={source.excerpt}
            label={`Recorded text · ${scenarioHeading[source.consentScenario!].toLowerCase()}`}
          />
        ))}
      </div>
    </Card>
  );
}

function List({ children }: { children: ReactNode }) {
  return (
    <Card className="block min-w-0 p-0">
      <ul className="list-none divide-y divide-separator p-0">{children}</ul>
    </Card>
  );
}

function Stats({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {rows.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-default/50 px-3 py-2">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="text-base font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Everything the scanner recorded, grouped by kind: the browser visits as a
 * comparison, fingerprinting, the server, and the pages read. Other pages
 * are compared under "Other pages we visited"; their records open from there. Long recorded
 * text stays folded away.
 */
export function EvidenceSection({ sources }: { sources: Evidence[] }) {
  const of = <T extends Observation["type"]>(type: T) =>
    sources.filter((s) => s.observation?.type === type) as (Evidence & {
      observation: Of<T>;
    })[];
  const homepage = of("browser_consent_counts").filter(
    (s) => s.consentScenario,
  );
  const unscoped = of("browser_consent_counts").filter(
    (s) => !s.consentScenario,
  );
  const pages = of("browser_content_page");
  const requests = of("browser_request_fields").filter(
    (s) => s.consentScenario,
  );
  const server = sources.filter((s) =>
    [
      "response_cookie_attributes",
      "dns_cname",
      "hosting",
      "html_resource_hosts",
    ].includes(s.observation?.type ?? ""),
  );
  const handled = new Set([
    ...homepage,
    ...pages,
    ...of("browser_fingerprinting"),
    ...of("browser_request_fields"),
    ...server,
  ]);
  const read = sources.filter(
    (s) => !handled.has(s) || unscoped.includes(s as never),
  );

  if (!sources.length)
    return <p className="text-muted">No source material was retrieved.</p>;
  return (
    <div className="grid min-w-0 gap-8">
      {homepage.length > 0 && (
        <Group
          title="Browser visits"
          description="The homepage opened three times in a fresh browser: before any choice, after rejecting and after accepting."
        >
          <VisitComparison visits={homepage} records={requests} />
        </Group>
      )}

      {server.length > 0 && (
        <Group title="Server and network">
          <List>
            {server.map((source) => {
              const o = source.observation!;
              if (o.type === "response_cookie_attributes")
                return (
                  <EvidenceItem
                    key={source.id}
                    source={source}
                    icon="cookie"
                    title="Cookies set by the server"
                  >
                    <Stats
                      rows={[
                        ["Set-Cookie", o.count],
                        ["Secure", o.secure],
                        ["HttpOnly", o.httpOnly],
                        ["SameSite", o.sameSite],
                      ]}
                    />
                  </EvidenceItem>
                );
              if (o.type === "hosting")
                return (
                  <EvidenceItem
                    key={source.id}
                    source={source}
                    icon="server"
                    title="Where the site is hosted"
                  >
                    <p className="text-sm">
                      {o.network ?? o.host?.name ?? "Unknown network"}
                      {(o.networkCountry || o.host?.country) && (
                        <span className="text-muted">
                          {" · "}
                          {country(o.networkCountry || o.host?.country)}
                        </span>
                      )}
                      {o.cdn && (
                        <span className="text-muted">
                          {" "}
                          · served through {o.cdn.name}
                        </span>
                      )}
                    </p>
                    {o.ip && (
                      <p className="font-mono text-xs text-muted">
                        {o.ip}
                        {o.asn ? ` · AS${o.asn}` : ""}
                      </p>
                    )}
                  </EvidenceItem>
                );
              if (o.type === "dns_cname")
                return (
                  <EvidenceItem
                    key={source.id}
                    source={source}
                    icon="globe"
                    title="DNS routing"
                  >
                    <Chips label="Routed through" items={o.targets} />
                  </EvidenceItem>
                );
              if (o.type === "html_resource_hosts")
                return (
                  <EvidenceItem
                    key={source.id}
                    source={source}
                    icon="policy"
                    title="Hosts named in the homepage code"
                  >
                    <Chips label="Hosts" items={o.hosts} />
                    <p className="text-xs text-muted">
                      Referenced in script and iframe tags; not loaded by this
                      check.
                    </p>
                  </EvidenceItem>
                );
              return null;
            })}
          </List>
        </Group>
      )}

      {read.length > 0 && (
        <Group
          title="Pages read"
          description="Text the scanner read and quotes from."
        >
          <List>
            {read.map((source) => (
              <EvidenceItem
                key={source.id}
                source={source}
                icon="policy"
                title={
                  source.observation?.type === "policy_section"
                    ? source.observation.heading
                    : source.observation?.type === "provider_policy"
                      ? source.observation.providerHost + " privacy policy"
                      : readTitle(source.url)
                }
              >
                <Quote text={source.excerpt} />
              </EvidenceItem>
            ))}
          </List>
        </Group>
      )}
    </div>
  );
}
