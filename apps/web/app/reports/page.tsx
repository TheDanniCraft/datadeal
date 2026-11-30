import type { Metadata } from "next";
import { connection } from "next/server";
import { DomainSearch } from "../search";
import { RecentReportList } from "../recent-report-list";
import { database } from "../../lib/reports";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { PageHeader, PageIntro } from "../page-header";

export const metadata: Metadata = {
  title: "All reports",
  description:
    "Privacy ratings of websites DataDeal scanned recently, free to open.",
};

/** Every rated site scanned lately, so new visitors can see what DataDeal finds. */
export default async function ReportsPage() {
  await connection();
  const reports = (
    (await database?.recentPublishedDomains({ limit: 200 })) ?? []
  ).filter(({ score }) => score !== null);
  return (
    <div className="grid gap-10 py-10 md:gap-12 md:py-16">
      <PageHeader title="All reports">
        <PageIntro>
          {reports.length} sites scanned in the last 90 days, newest first.
          Every report is free to open; the advanced view is a short ad away.
        </PageIntro>
        <div className="mt-4">
          <DomainSearch />
        </div>
      </PageHeader>
      {reports.length ? (
        <RecentReportList reports={reports} />
      ) : (
        <EmptyState className="rounded-2xl bg-surface">
          <EmptyState.Header>
            <EmptyState.Title>No reports yet</EmptyState.Title>
            <EmptyState.Description>
              Check a website above to create the first one.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      )}
    </div>
  );
}
