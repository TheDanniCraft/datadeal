import { headers } from "next/headers";
import Link from "next/link";
import { SiteAvatar } from "./site-avatar";
import { Chip } from "@heroui/react/chip";
import { buttonVariants } from "@heroui/styles";
import { proIncludedWatches } from "@datadeal/contracts/paper-plane";
import {
  describeWatchSchedule,
  watchCheckCost,
} from "@datadeal/contracts/watch-schedule";
import {
  AccountCard,
  AccountEmpty,
  AccountLink,
  AccountRow,
  AccountScreen,
  AccountSection,
} from "../account-ui";
import { auth } from "../../../lib/auth";
import { proPlansPath } from "../../../lib/checkout-return";
import { pointsEnabled } from "../../../lib/local-reward";
import { LocalDate } from "../../../lib/local-date";
import { database } from "../../../lib/reports";
import { RecentReportList } from "../../recent-report-list";
import { RemoveSaved, SaveForm } from "./library-controls";
import { WatchButton } from "../../report/[domain]/keep-updated";

export const dynamic = "force-dynamic";

const nextCheckFormat: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
};

type Rated = {
  domain: string;
  score: number | null;
  grade: string;
};

function SiteIcon({ domain }: { domain: string }) {
  return (
    <SiteAvatar domain={domain} src={`/api/v1/domains/${domain}/favicon`} />
  );
}

function Score({ rating }: { rating?: Rated }) {
  if (!rating || rating.score === null) return null;
  return (
    <Chip
      data-rating={rating.grade.toLowerCase()}
      className="h-10 w-12 justify-center rounded-xl bg-[color-mix(in_oklab,var(--rating,var(--muted))_12%,var(--surface))] p-0 text-[var(--rating,var(--muted))]"
      aria-label={`${rating.score} out of 100, ${rating.grade}`}
    >
      <Chip.Label
        aria-hidden="true"
        className="text-lg leading-none font-semibold tabular-nums"
      >
        {rating.score}
      </Chip.Label>
    </Chip>
  );
}

/**
 * Everything kept with an account: saved sites (free), reports unlocked
 * with ads or points, and the sites being watched.
 */
export default async function LibraryPage() {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session || !database)
    return (
      <AccountScreen
        title="Library"
        description="Your saved sites and unlocked reports."
      >
        <AccountEmpty
          symbol="watchlist"
          title="Keep sites and reports"
          action={
            <AccountLink href="/account?returnTo=/account/library">
              Sign in
            </AccountLink>
          }
        >
          A free account saves sites and keeps the reports you unlock.
        </AccountEmpty>
      </AccountScreen>
    );
  const userId = session.user.id;
  const points = pointsEnabled();
  const [pro, saved, alerts, monitors, stopped, unlocked, wallet] =
    await Promise.all([
      database.hasPro(userId),
      database.listWatchlist(userId),
      database.documentAlerts(userId),
      points ? database.listWatches(userId) : [],
      points ? database.stoppedWatches(userId) : [],
      database.unlockedDomains(userId),
      points ? database.reportPointWallet(userId) : null,
    ]);
  const sites = [
    ...saved.map((item) => ({
      domain: item.domain,
      saved: true,
      since: item.created_at,
      proWatch: item.document_alerts,
    })),
    ...monitors
      .map((watch) => watch.domain)
      .filter((domain) => !saved.some((item) => item.domain === domain))
      .map((domain) => ({
        domain,
        saved: false,
        since: null,
        proWatch: false,
      })),
    // Watches that ran out of points stay listed for 30 days.
    ...stopped
      .map((item) => item.domain)
      .filter(
        (domain) =>
          !saved.some((item) => item.domain === domain) &&
          !monitors.some((watch) => watch.domain === domain),
      )
      .map((domain) => ({
        domain,
        saved: false,
        since: null,
        proWatch: false,
      })),
  ];
  const [ratings, unlockedReports] = await Promise.all([
    database.latestReports(sites.map((site) => site.domain)),
    database.latestReports(unlocked),
  ]);
  const rating = (domain: string) =>
    ratings.find((item) => item.domain === domain);
  const proWatches = pro
    ? saved.filter((item) => item.document_alerts).length
    : 0;
  // Changes are listed for anyone watching a site, with Pro or with points.
  const anyWatch = proWatches > 0 || monitors.length > 0;

  return (
    <AccountScreen
      title="Library"
      description="Sites you saved and reports you unlocked. Watch a site to have it rescanned regularly."
      current="/account/library"
    >
      <AccountSection
        title="Saved sites"
        description={
          pro
            ? "Watching turns on weekly rescans and an email when the score or privacy documents change."
            : points
              ? `Saving is free. Watching rechecks a site on a schedule you pick, ${watchCheckCost} points per check, and emails you when it changes.`
              : "Saving is free. Watching with weekly rescans and alerts is part of Pro."
        }
        action={<SaveForm />}
      >
        {sites.length === 0 ? (
          <AccountEmpty symbol="watchlist" title="Nothing saved yet">
            Save a site above, or press Save on any report.
          </AccountEmpty>
        ) : (
          <AccountCard>
            {sites.map((site) => {
              // Pro covers a few watches; past those, sites are watched with points.
              const usePro =
                pro &&
                (site.proWatch || proWatches < proIncludedWatches || !points);
              const watching = usePro
                ? site.proWatch
                : monitors.some((watch) => watch.domain === site.domain);
              const watch = monitors.find(
                (item) => item.domain === site.domain,
              );
              const ended = !watching
                ? stopped.find((item) => item.domain === site.domain)
                : undefined;
              return (
                <AccountRow
                  key={site.domain}
                  media={<SiteIcon domain={site.domain} />}
                  title={
                    <Link
                      className="hover:underline"
                      href={"/report/" + site.domain}
                    >
                      {site.domain}
                    </Link>
                  }
                  description={
                    watching ? (
                      usePro ? (
                        "Watching · weekly rescans and email alerts"
                      ) : (
                        <>
                          Watching{" "}
                          {watch ? describeWatchSchedule(watch.schedule) : ""} ·{" "}
                          {watchCheckCost} points per check
                          {watch && (
                            <>
                              {" "}
                              · Next check{" "}
                              <LocalDate
                                value={watch.nextCheckAt}
                                options={nextCheckFormat}
                              />
                            </>
                          )}
                        </>
                      )
                    ) : ended ? (
                      <>
                        Stopped: not enough points ·{" "}
                        <LocalDate value={ended.stoppedAt} />
                      </>
                    ) : site.since ? (
                      <>
                        Saved <LocalDate value={site.since} />
                      </>
                    ) : (
                      "Saved"
                    )
                  }
                >
                  <Score rating={rating(site.domain)} />
                  {ended && (
                    <WatchButton
                      host={site.domain}
                      watching={false}
                      mode="points"
                      balance={wallet?.balance ?? 0}
                      saved={site.saved}
                      schedule={ended.schedule}
                      label="Start again"
                    />
                  )}
                  {!ended && (pro || points) && (
                    <WatchButton
                      host={site.domain}
                      watching={watching}
                      mode={usePro ? "pro" : "points"}
                      label={watching ? "Watching" : "Watch"}
                      balance={wallet?.balance ?? 0}
                      saved={site.saved}
                      schedule={watch?.schedule}
                      included={
                        usePro
                          ? { used: proWatches, limit: proIncludedWatches }
                          : undefined
                      }
                    />
                  )}
                  {site.saved && <RemoveSaved domain={site.domain} />}
                </AccountRow>
              );
            })}
          </AccountCard>
        )}
        {!pro && (
          <AccountCard>
            <AccountRow
              title="Watch without points"
              description="Pro includes watching with email alerts, ad-free reports and more."
            >
              <Link
                href={proPlansPath}
                className={buttonVariants({ size: "sm", variant: "secondary" })}
              >
                See Pro
              </Link>
            </AccountRow>
          </AccountCard>
        )}
      </AccountSection>

      <AccountSection
        title="Unlocked reports"
        description={
          pro
            ? "Pro opens every report. Reports you unlocked before stay here."
            : "Reports you opened with an ad or points. Each one is a single scan; a newer scan needs a new unlock unless you watch the site."
        }
      >
        {unlockedReports.length ? (
          <RecentReportList reports={unlockedReports} />
        ) : (
          <AccountEmpty symbol="docs" title="No unlocked reports yet">
            Open a report and watch a short ad, or use points, to keep its
            advanced view here.
          </AccountEmpty>
        )}
      </AccountSection>

      {anyWatch && (
        <AccountSection
          title="Changes"
          description="What the latest scans of your watched sites found."
        >
          {alerts.length ? (
            <AccountCard>
              {alerts.map((item) => (
                <AccountRow
                  key={item.scan_id}
                  title={item.domain}
                  description={
                    <>
                      {item.score_before !== null &&
                        `Score ${item.score_before} → ${item.score_after} · `}
                      {item.document_count > 0 &&
                        `${item.document_count} changed ${item.document_count === 1 ? "document" : "documents"} · `}
                      <LocalDate value={item.created_at} />
                    </>
                  }
                >
                  <Link
                    className={buttonVariants({ size: "sm", variant: "ghost" })}
                    href={`/report/${item.domain}?scan=${item.scan_id}#history`}
                  >
                    View
                  </Link>
                </AccountRow>
              ))}
            </AccountCard>
          ) : (
            <AccountEmpty symbol="alerts" title="No changes yet">
              When a rescan finds a new score or changed documents, it shows up
              here.
            </AccountEmpty>
          )}
        </AccountSection>
      )}
    </AccountScreen>
  );
}
