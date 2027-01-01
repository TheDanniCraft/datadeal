import { Alert } from "@heroui/react/alert";
import { Card } from "@heroui/react/card";
import {
  connectionFilter,
  insightMinimum,
  matchesConnection,
  parseTags,
} from "@datadeal/database";
import { database } from "../../lib/reports";
import { remember } from "../../lib/remember";
import { groupName, parseGroups } from "../../lib/insight-tags";
import { currentFacts } from "../../lib/insight-fact-data";
import {
  GroupFigureTable,
  InsightFigures,
  ScoreChart,
  type FigureRow,
} from "./insights-charts";
import { FactCards } from "./fact-cards";
import { RegionSection } from "./insights-map";
import { DrillDown } from "./drill-down";
import { WebCanvas } from "./web-canvas";
import { layoutNetwork } from "../../lib/web-network";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = pageMetadata({
  path: "/insights",
  title: "Insights",
  description:
    "What the websites DataDeal has scanned have in common: scores, trackers, countries and cookie banners. Filter and compare groups side by side.",
});
export const dynamic = "force-dynamic";

const sitesLabel = (count: number) =>
  count === 1 ? "1 site" : `${count} sites`;

// Kept until a report changes, and looked at again every ten minutes. The
// worker rebuilds the facts after each scan; this catches what it missed.
const keptFor = { freshForMs: 10 * 60_000, keep: 30 };
const answer = <T,>(load: (db: NonNullable<typeof database>) => Promise<T>) =>
  remember(async () => load(database!), { ...keptFor, keep: 2 });

const refreshed = answer((db) => db.refreshSiteFacts());
const everySite = answer((db) =>
  Promise.all([db.insights([]), db.insightBreakdown([])]),
);
const everyFact = answer(currentFacts);

/** One group's figures; the key is the reports' version and the group's tags. */
const groupFigures = remember(async (key: string) => {
  const db = database!;
  const tags: string[] = JSON.parse(key.slice(key.indexOf(" ") + 1));
  const [insight, countries, breakdown, web] = await Promise.all([
    db.insights(tags),
    db.insightCountries(tags),
    db.insightBreakdown(tags),
    db.siteNetwork(tags),
  ]);
  return {
    tags,
    name: groupName(tags),
    insight,
    countries,
    breakdown,
    // Choosing a purpose, company or service draws only those links.
    web: {
      total: web.total,
      network: layoutNetwork(
        web.sites.map((site) => ({
          ...site,
          connections: site.connections.filter((connection) =>
            matchesConnection(connection, connectionFilter(tags)),
          ),
        })),
      ),
    },
  };
}, keptFor);

const bandName = (index: number) =>
  index === 9 ? "90–100" : `${index * 10}–${index * 10 + 9}`;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-3 *:min-w-0">
      <div>
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<{ g?: string | string[] }>;
}) {
  const query = await searchParams;
  const groups = parseGroups(query.g, parseTags);
  if (!database)
    return (
      <p className="py-16 text-muted">Insights are unavailable right now.</p>
    );
  const version = await database.publishedVersion();
  await refreshed(version).catch(() => undefined);
  const [[everything, overall], data] = await Promise.all([
    everySite(version),
    Promise.all(
      groups.map((tags) => groupFigures(`${version} ${JSON.stringify(tags)}`)),
    ),
  ]);
  const total = everything.summary.sites;
  const single = data.length === 1;
  const first = data[0];

  // Facts about all sites, when no filter is set.
  const facts =
    single && !first.tags.length ? (await everyFact(version)).facts : [];

  const small = data.filter(
    (group) => group.insight.summary.sites < insightMinimum,
  );
  const share = (count: number, sites: number) =>
    sites ? Math.round((count / sites) * 100) : 0;
  const rows: FigureRow[] = [
    {
      label: "Median score",
      values: data.map((group) => group.insight.summary.median),
      unit: "/100",
      lowerIsBetter: false,
    },
    ...(
      [
        ["Track before you choose", "tracks"],
        ["Send data outside the EU", "outside_eu"],
        ["Fingerprint your browser", "fingerprinting"],
      ] as const
    ).map(([label, key]) => ({
      label,
      values: data.map(({ insight: { summary } }) => {
        const sites = key === "tracks" ? summary.rated : summary.sites;
        return sites ? share(summary[key], sites) : null;
      }),
      unit: "%",
      lowerIsBetter: true,
    })),
    {
      label: "Fair cookie banner",
      values: data.map((group) =>
        group.insight.summary.with_banner
          ? share(
              group.insight.summary.fair_banner,
              group.insight.summary.with_banner,
            )
          : null,
      ),
      unit: "%",
      lowerIsBetter: false,
    },
    {
      label: "Cookies after Accept all",
      values: data.map((group) => group.insight.summary.cookies_accepted),
      unit: " median",
      lowerIsBetter: true,
    },
  ];
  const bands = Array.from({ length: 10 }, (_, index) => {
    const row: Record<string, number | string> = { band: bandName(index) };
    data.forEach((group, at) => {
      const sites =
        group.insight.histogram.find((bucket) => bucket.bucket === index + 1)
          ?.sites ?? 0;
      row["g" + at] = single
        ? sites
        : group.insight.summary.rated
          ? Math.round((sites / group.insight.summary.rated) * 100)
          : 0;
    });
    return row;
  });
  const summary = first.insight.summary;

  return (
    <article className="mx-auto grid max-w-5xl gap-10 py-8 *:min-w-0 md:py-16">
      <header className="grid max-w-prose gap-3">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
          Insights
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          What the {total} websites DataDeal has scanned have in common. Filter
          by country, tracker or behaviour, and compare up to three groups side
          by side.
        </p>
      </header>

      {small.length > 0 && (
        <section aria-label="Sample size">
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>
                {small
                  .map(
                    (group) =>
                      `${group.name}: ${sitesLabel(group.insight.summary.sites)}`,
                  )
                  .join(" · ")}
              </Alert.Title>
              <Alert.Description>
                Below {insightMinimum} sites the figures describe these sites,
                not the group as a whole. Treat differences as a hint.
              </Alert.Description>
            </Alert.Content>
          </Alert>
        </section>
      )}

      <Section
        id="drill"
        title="Explore"
        description="Break the sites down by type, purpose, company, service or country, press a row to go one level deeper, and compare groups side by side."
      >
        <DrillDown
          groups={data.map((group) => ({
            name: group.name,
            tags: group.tags,
            sites: group.insight.summary.sites,
            rows: group.breakdown,
            list: group.insight.sites,
          }))}
          overall={Object.fromEntries(
            overall.map((row) => [row.tag, row.sites]),
          )}
          total={total}
        />
      </Section>

      {data.some((group) => group.insight.summary.sites > 0) && (
        <>
          <Section id="glance" title="At a glance">
            {single ? (
              <InsightFigures
                figures={[
                  {
                    title: "Sites",
                    value: summary.sites,
                    note: first.tags.length ? `of ${total} scanned` : "scanned",
                  },
                  {
                    title: "Median score",
                    value: summary.median ?? 0,
                    note: `out of 100 · ${summary.rated} rated`,
                  },
                  {
                    title: "Track before you choose",
                    value: summary.rated ? summary.tracks / summary.rated : 0,
                    style: "percent",
                    note: `${summary.tracks} of ${summary.rated} rated`,
                  },
                  {
                    title: "Send data outside the EU",
                    value: summary.sites
                      ? summary.outside_eu / summary.sites
                      : 0,
                    style: "percent",
                    note: sitesLabel(summary.outside_eu),
                  },
                  {
                    title: "Fingerprint your browser",
                    value: summary.sites
                      ? summary.fingerprinting / summary.sites
                      : 0,
                    style: "percent",
                    note: sitesLabel(summary.fingerprinting),
                  },
                  {
                    title: "Cookies after Accept all",
                    value: summary.cookies_accepted ?? 0,
                    note: "median per site",
                  },
                ]}
              />
            ) : (
              <GroupFigureTable
                names={data.map((group) => group.name)}
                sites={data.map((group) => group.insight.summary.sites)}
                rows={rows}
              />
            )}
            <Card className="grid gap-3 p-5">
              <div>
                <Card.Title className="text-base font-semibold">
                  Score distribution
                </Card.Title>
                <Card.Description className="text-xs">
                  {single
                    ? "Rated sites per score band."
                    : "Share of each group's rated sites per score band."}
                </Card.Description>
              </div>
              <ScoreChart
                bands={bands}
                names={data.map((group) => group.name)}
                unit={single ? undefined : "%"}
              />
            </Card>
          </Section>

          <Section
            id="web"
            title="How the web is connected"
            description="Every scanned site and the companies and services they share. The big hubs are the ones most sites use."
          >
            <WebCanvas
              groups={data.map((group) => ({
                name: group.name,
                tags: group.tags,
                total: group.web.total,
                network: group.web.network,
              }))}
            />
          </Section>

          {facts.length > 0 && (
            <Section id="facts" title="In numbers">
              <FactCards facts={facts} />
            </Section>
          )}

          <Section
            id="region"
            title="By region"
            description="Where the sites' companies are based and where their servers are."
          >
            <RegionSection
              groups={data.map((group) => ({
                name: group.name,
                tags: group.tags,
                counts: group.countries,
              }))}
            />
          </Section>
        </>
      )}
    </article>
  );
}
