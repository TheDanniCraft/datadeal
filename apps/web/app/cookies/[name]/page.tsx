import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { appOrigin } from "@datadeal/config";
import { PageHeader, sectionHeading } from "../../page-header";
import {
  cookieBySlug,
  cookiePath,
  cookies,
  purposeAdvice,
} from "../../../lib/cookies";
import { currentCookieFigures } from "../../../lib/cookie-figures";
import { lifetimeLabels } from "../../../lib/cookie-stats";
import { textLink } from "../../../lib/link-style";
import { pageMetadata } from "../../../lib/page-metadata";
import { StructuredData, breadcrumbs } from "../../structured-data";
import { PurposeChip } from "../purpose-chip";

type Props = { params: Promise<{ name: string }> };

/** Sites listed by name; the count above them covers the rest. */
const listed = 24;

async function entryOf(params: Props["params"]) {
  const { name } = await params;
  return cookieBySlug(decodeURIComponent(name));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = await entryOf(params);
  if (!entry) notFound();
  return pageMetadata({
    path: cookiePath(entry.slug),
    title: `${entry.name} cookie: what it is and who sets it`,
    description: `${entry.name} belongs to ${entry.owner}. ${entry.summary} See how long it stays and which websites use it.`,
  });
}

/** One cookie: what it does, from its maker, and where our scans met it. */
export default async function CookiePage({ params }: Props) {
  const entry = await entryOf(params);
  if (!entry) notFound();
  await connection();
  const figures = await currentCookieFigures();
  const stats = figures?.cookies.get(entry.slug);
  const related = cookies.filter(
    (other) => other.company === entry.company && other.slug !== entry.slug,
  );
  // Others of the same kind, starting behind this one, so that every cookie is
  // linked from several others.
  const at = cookies.indexOf(entry);
  const alike = [...cookies.slice(at + 1), ...cookies.slice(0, at)]
    .filter(
      (other) =>
        other.purpose === entry.purpose && other.company !== entry.company,
    )
    .slice(0, 8);
  const facts: (readonly [string, string])[] = [
    ["Belongs to", entry.owner],
    ...(entry.stays ? [["Stays, says its maker", entry.stays] as const] : []),
    ...(stats?.lifetime
      ? [["Stays, in our scans", lifetimeLabels[stats.lifetime]] as const]
      : []),
    ...(figures && stats
      ? [
          [
            "Found on",
            `${stats.sites.length} of ${figures.total} websites`,
          ] as const,
          [
            "There before any choice",
            `on ${stats.before} of those ${stats.sites.length}`,
          ] as const,
          [
            "Stored under",
            stats.own === stats.sites.length
              ? "the website’s own domain"
              : stats.own === 0
                ? "another company’s domain"
                : "the website’s own domain or another company’s",
          ] as const,
        ]
      : []),
  ];
  return (
    <article className="grid max-w-3xl gap-10 py-10 md:gap-12 md:py-16">
      <StructuredData
        data={[
          breadcrumbs(
            ["Cookie database", "/cookies"],
            [entry.name, cookiePath(entry.slug)],
          ),
          {
            "@type": "DefinedTerm",
            name: entry.name,
            description: entry.summary,
            url: appOrigin() + cookiePath(entry.slug),
            inDefinedTermSet: `${appOrigin()}/cookies`,
          },
        ]}
      />
      <div className="grid gap-6">
        <Link
          href="/cookies"
          className="w-fit text-sm text-muted no-underline hover:text-foreground"
        >
          ← Cookie database
        </Link>
        <PageHeader
          title={<span className="font-mono wrap-anywhere">{entry.name}</span>}
          badge={<PurposeChip purpose={entry.purpose} />}
        >
          <p className="max-w-prose text-lg leading-relaxed">{entry.summary}</p>
        </PageHeader>
      </div>

      <dl className="divide-y divide-separator rounded-2xl bg-surface px-5">
        {facts.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-6 py-3.5">
            <dt className="text-muted">{name}</dt>
            <dd className="text-end font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="grid max-w-prose gap-4 leading-relaxed">
        <h2 className={sectionHeading}>What it does</h2>
        {entry.details.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className="text-sm text-muted">
          Source:{" "}
          <a className={textLink} href={entry.source.url} rel="noopener">
            {entry.source.label}
          </a>
        </p>
      </section>

      <section className="grid max-w-prose gap-4 leading-relaxed">
        <h2 className={sectionHeading}>Should you delete it?</h2>
        <p>{purposeAdvice[entry.purpose]}</p>
      </section>

      {stats && (
        <section className="grid gap-4">
          <h2 className={sectionHeading}>Websites where we found it</h2>
          <ul className="flex flex-wrap gap-2">
            {stats.sites.slice(0, listed).map((domain) => (
              <li key={domain}>
                <Link
                  href={`/report/${encodeURIComponent(domain)}`}
                  className="inline-block rounded-full bg-surface px-3.5 py-1.5 text-sm no-underline transition-colors hover:bg-surface-secondary"
                >
                  {domain}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            {stats.sites.length > listed &&
              `And ${stats.sites.length - listed} more. `}
            From the latest scan of each site, over all our visits, including
            the one where we accept everything.
          </p>
        </section>
      )}

      <CookieLinks title={`More from ${entry.company}`} entries={related} />
      <CookieLinks title="Cookies of the same kind" entries={alike} />

      <p className="max-w-prose text-muted">
        Want to read the next one yourself?{" "}
        <Link className={textLink} href="/articles/cookie-names-explained">
          How cookie names are built
        </Link>{" "}
        explains the pattern, and{" "}
        <Link className={textLink} href="/articles/good-cookie-bad-cookie">
          four questions
        </Link>{" "}
        tell a good cookie from a bad one.
      </p>
    </article>
  );
}

function CookieLinks({
  title,
  entries,
}: {
  title: string;
  entries: readonly (typeof cookies)[number][];
}) {
  if (!entries.length) return null;
  return (
    <section className="grid gap-4">
      <h2 className={sectionHeading}>{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {entries.map((entry) => (
          <li key={entry.slug}>
            <Link
              href={cookiePath(entry.slug)}
              className="inline-block rounded-full bg-surface px-3.5 py-1.5 font-mono text-sm no-underline transition-colors hover:bg-surface-secondary"
            >
              {entry.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
