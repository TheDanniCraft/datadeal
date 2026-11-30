"use client";

import Link from "next/link";
import { ItemCard } from "@heroui-pro/react/item-card";
import { Avatar } from "@heroui/react/avatar";
import { Chip } from "@heroui/react/chip";
import { noChoiceVisitLabel, scenarioLabel } from "@datadeal/contracts";
import { ReportIcon } from "./report/[domain]/report-icon";
import type { ReportSignals } from "@datadeal/scoring";
import { ReportSignalIcons } from "./report/[domain]/report-signals";

export function RecentReportList({
  reports,
}: {
  reports: {
    domain: string;
    scanId: string;
    score: number | null;
    grade: string;
    headlineScenario: keyof typeof scenarioLabel;
    noChoiceVisit?: boolean;
    signals?: ReportSignals;
  }[];
}) {
  return (
    <div className="@container">
      <ul className="grid gap-3 @2xl:grid-cols-2">
        {reports.map(
          ({
            domain,
            score,
            grade,
            signals,
            headlineScenario,
            noChoiceVisit,
          }) => (
            <li key={domain} className="grid">
              <Link
                className="group grid rounded-2xl"
                href={`/report/${domain}`}
              >
                <ItemCard className="h-full min-h-16 px-4 group-hover:bg-surface-secondary">
                  <ItemCard.Icon className="size-8 shrink-0 rounded-none bg-transparent p-0">
                    <Avatar
                      size="sm"
                      aria-hidden="true"
                      className="size-8 rounded-none bg-transparent"
                    >
                      <Avatar.Image
                        className="size-full rounded-md bg-white object-contain p-0.5"
                        alt=""
                        src={`/api/v1/domains/${domain}/favicon`}
                      />
                      <Avatar.Fallback className="bg-transparent text-muted">
                        <ReportIcon name="globe" />
                      </Avatar.Fallback>
                    </Avatar>
                  </ItemCard.Icon>
                  <ItemCard.Content>
                    <ItemCard.Title className="break-all">
                      {domain}
                    </ItemCard.Title>
                    {signals ? (
                      <ReportSignalIcons
                        signals={signals}
                        plain
                        className="mt-1"
                      />
                    ) : (
                      <ItemCard.Description>
                        {noChoiceVisit
                          ? noChoiceVisitLabel
                          : scenarioLabel[headlineScenario]}
                      </ItemCard.Description>
                    )}
                  </ItemCard.Content>
                  <ItemCard.Action>
                    <Chip
                      data-rating={grade.toLowerCase()}
                      className="h-10 w-12 justify-center rounded-xl bg-[color-mix(in_oklab,var(--rating,var(--muted))_12%,var(--surface))] p-0 text-[var(--rating,var(--muted))]"
                      aria-label={
                        score === null
                          ? "Unrated"
                          : `${score} out of 100, ${grade}`
                      }
                    >
                      <Chip.Label
                        aria-hidden="true"
                        className="text-lg leading-none font-semibold tabular-nums"
                      >
                        {score ?? "–"}
                      </Chip.Label>
                    </Chip>
                  </ItemCard.Action>
                </ItemCard>
              </Link>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
