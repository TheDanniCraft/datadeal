import Link from "next/link";
import { cardVariants } from "@heroui/styles";
import type { ReactNode } from "react";
import { database } from "../../lib/reports";
import { proPlansPath } from "../../lib/checkout-return";
import { RecentReportList } from "../recent-report-list";
import { AccountEmpty, AccountIcon } from "./account-ui";
import type { AccountSymbol } from "./account-icon";
import { LocalDate } from "../../lib/local-date";
import { defaultReportPointCost } from "@datadeal/contracts/paper-plane";

function Tile({
  href,
  icon,
  label,
  value,
  note,
}: {
  href: string;
  icon: AccountSymbol;
  label: string;
  value: string;
  note: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cardVariants().base({
        className: "gap-1 transition-colors hover:bg-surface-secondary",
      })}
    >
      <span className="flex items-center gap-2 text-xs text-muted">
        <AccountIcon name={icon} />
        {label}
      </span>
      <span className="mt-1 text-2xl leading-none font-semibold tabular-nums">
        {value}
      </span>
      <span className="text-xs text-muted">{note}</span>
    </Link>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** The signed-in account home: plan, points, reports and followed sites. */
export async function AccountOverview({
  userId,
  points,
}: {
  userId: string;
  points: boolean;
}) {
  if (!database) return null;
  const [billing, wallet, unlocked, saved, monitors] = await Promise.all([
    database.billingSummary(userId),
    points ? database.reportPointWallet(userId) : null,
    database.unlockedDomains(userId),
    database.listWatchlist(userId),
    points ? database.listMonitors(userId) : [],
  ]);
  const pro = Boolean(billing?.has_access);
  // Pro watches and points watches together, each site counted once.
  const watching = new Set([
    ...(pro
      ? saved.filter((item) => item.document_alerts).map((item) => item.domain)
      : []),
    ...monitors,
  ]).size;
  const recent = await database.latestReports(unlocked.slice(0, 4));

  return (
    <div className="grid gap-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          href={pro ? "/account/billing" : proPlansPath}
          icon="billing"
          label="Plan"
          value={pro ? "Pro" : "Free"}
          note={
            pro && billing ? (
              <>
                {billing.status === "canceled" ? "Ends " : "Renews "}
                <LocalDate value={billing.access_until} />
              </>
            ) : (
              "See what Pro adds"
            )
          }
        />
        {wallet && (
          <Tile
            href="/account/rewards"
            icon="points"
            label="Points"
            value={wallet.balance.toLocaleString("en")}
            note={
              wallet.tickets.length > 0
                ? wallet.tickets.length === 1
                  ? "1 free flight waiting"
                  : `${wallet.tickets.length} free flights waiting`
                : `Enough for ${Math.floor(wallet.balance / defaultReportPointCost).toLocaleString("en")} unlocks`
            }
          />
        )}
        <Tile
          href="/account/library"
          icon="watchlist"
          label="Saved sites"
          value={String(saved.length)}
          note={watching ? `${watching} watched` : "in your library"}
        />
        <Tile
          href="/account/library"
          icon="docs"
          label="Unlocked reports"
          value={pro ? "All" : String(unlocked.length)}
          note={pro ? "included with Pro" : "in your library"}
        />
      </div>

      <Section
        title="Recently unlocked"
        action={
          <Link
            className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current text-sm"
            href="/account/library"
          >
            Open library
          </Link>
        }
      >
        {recent.length ? (
          <RecentReportList reports={recent} />
        ) : (
          <AccountEmpty
            symbol="docs"
            title={
              pro ? "Every report is open to you" : "No unlocked reports yet"
            }
          >
            {pro
              ? "Pro includes the advanced view of every report."
              : "Open a report and watch a short ad, or spend points, to keep its advanced view."}
          </AccountEmpty>
        )}
      </Section>
    </div>
  );
}
