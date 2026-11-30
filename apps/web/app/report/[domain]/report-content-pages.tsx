"use client";

import { Table, buttonVariants } from "@heroui/react";
import { biggestContentPageDifference } from "../../../lib/content-page-difference";
import {
  domainCount,
  pageName,
  type PublicContentPageSample,
} from "../../../lib/content-pages";

const columns = [
  ["default", "Before you choose"],
  ["rejected", "After rejecting"],
  ["accepted", "After accepting"],
] as const;
type Scenario = (typeof columns)[number][0];
type Visit = { id: string; outside: number };

function Count({ visit, label }: { visit?: Visit; label: string }) {
  if (!visit) return <span className="text-muted">–</span>;
  return (
    <a
      href={"#evidence-" + visit.id}
      aria-haspopup="dialog"
      aria-label={label + ", " + domainCount(visit.outside)}
      className={buttonVariants({
        variant: "ghost",
        size: "sm",
        className: "tabular-nums",
      })}
    >
      {visit.outside === 20 ? "20+" : visit.outside}
    </a>
  );
}

export function ReportContentPages({
  sample,
  homepage,
  homepageAccepted,
  homepageRejected,
}: {
  sample: PublicContentPageSample;
  homepage?: Visit;
  homepageAccepted?: Visit;
  homepageRejected?: Visit;
}) {
  if (!sample.pages.length) return null;
  const greatest = biggestContentPageDifference(sample, homepage);
  const names = new Map<string, string>();
  const used = new Map<string, number>();
  for (const { path } of sample.pages) {
    const name = pageName(path);
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    names.set(path, n > 1 ? `${name} ${n}` : name);
  }
  const rows: {
    key: string;
    name: string;
    path?: string;
    visits: Partial<Record<Scenario, Visit>>;
  }[] = [
    {
      key: "home",
      name: "Homepage",
      visits: {
        default: homepage,
        rejected: homepageRejected,
        accepted: homepageAccepted,
      },
    },
    ...sample.pages.map((page) => ({
      key: page.path,
      name: names.get(page.path)!,
      path: page.path,
      visits: Object.fromEntries(
        page.visits.flatMap(({ scenario, measurement }) =>
          measurement
            ? [[scenario, { id: measurement.id, outside: measurement.outside }]]
            : [],
        ),
      ) as Partial<Record<Scenario, Visit>>,
    })),
  ];
  // A page none of the visits could measure (it redirected, timed out or
  // showed a bot check) is a row of dashes: count it instead of listing it.
  const unmeasured = rows.filter(
    (row) => row.key !== "home" && !Object.keys(row.visits).length,
  ).length;
  const measured = rows.filter(
    (row) => row.key === "home" || Object.keys(row.visits).length,
  );
  if (measured.length < 2) return null;
  const shown = columns.filter(([scenario]) =>
    rows.some((row) => row.visits[scenario]),
  );
  const greatestName = greatest
    ? sample.pages.find((page) =>
        page.visits.some((v) => v.measurement?.id === greatest.id),
      )
    : undefined;

  return (
    <section
      aria-labelledby="content-pages-title"
      className="grid min-w-0 gap-3"
    >
      <div>
        <h2 id="content-pages-title" className="text-xl font-semibold">
          Other pages we visited
        </h2>
        <p className="text-sm text-muted">
          {greatest && homepage && greatestName
            ? `The ${names.get(greatestName.path)} page reached ${domainCount(greatest.outside)} before you choose, the homepage ${homepage.outside}.`
            : "Outside domains the browser reached on each page. Press a number to see that visit."}
        </p>
      </div>
      <Table className="min-w-0">
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Outside domains reached on each visited page"
            className="w-full text-sm"
          >
            <Table.Header>
              <Table.Column id="page" isRowHeader>
                Page
              </Table.Column>
              {shown.map(([scenario, label]) => (
                <Table.Column
                  key={scenario}
                  id={scenario}
                  className="text-center"
                >
                  {label}
                </Table.Column>
              ))}
            </Table.Header>
            <Table.Body>
              {measured.map((row) => (
                <Table.Row key={row.key} id={row.key}>
                  <Table.Cell className="font-medium">
                    <span title={row.path}>{row.name}</span>
                  </Table.Cell>
                  {shown.map(([scenario, label]) => (
                    <Table.Cell key={scenario} className="text-center">
                      <Count
                        visit={row.visits[scenario]}
                        label={`${row.name}, ${label}`}
                      />
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      {unmeasured > 0 && (
        <p className="text-xs text-muted">
          {unmeasured === 1
            ? "1 more page couldn't be measured."
            : `${unmeasured} more pages couldn't be measured.`}
        </p>
      )}
    </section>
  );
}
