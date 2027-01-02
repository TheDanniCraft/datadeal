import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@heroui/react/card";
import { buttonVariants } from "@heroui/styles";
import { EmptyState } from "@heroui-pro/react/empty-state";
import { appOrigin } from "@datadeal/config";
import { database } from "../../../../lib/reports";
import { currentFacts, factPath } from "../../../../lib/insight-fact-data";
import { ShareFact } from "../share-fact";

export const dynamic = "force-dynamic";

async function findFact(key: string) {
  if (!database) return undefined;
  const { facts } = await currentFacts(database);
  return facts.find((fact) => fact.key === decodeURIComponent(key));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>;
}): Promise<Metadata> {
  const { key } = await params;
  const fact = await findFact(key);
  // A fact that no longer holds has nothing to show in a search result.
  if (!fact) return { title: "Insights", robots: { index: false } };
  const title = `${fact.figure} ${fact.text}`;
  const image = appOrigin() + factPath(fact.key) + "/image";
  return {
    title: fact.figure + " · Insights",
    description: title,
    // The same figure is on the insights page, which is the one to index.
    alternates: { canonical: appOrigin() + "/insights" },
    openGraph: {
      title,
      description: `Based on ${fact.sites} websites scanned by DataDeal.`,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

/**
 * One fact on its own page: the link people share. It always shows the
 * figure as it stands now, and its preview image is the same picture.
 */
export default async function FactPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const fact = await findFact(key);
  if (!fact)
    return (
      <article className="mx-auto grid max-w-3xl py-16">
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Title>This fact no longer holds</EmptyState.Title>
            <EmptyState.Description>
              The figures change with every scan. The difference this link
              pointed to is now too small, or the group too small, to state.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Link href="/insights" className={buttonVariants()}>
              See the current insights
            </Link>
          </EmptyState.Content>
        </EmptyState>
      </article>
    );
  const path = factPath(fact.key);
  return (
    <article className="mx-auto grid max-w-3xl gap-6 py-8 md:py-16">
      <Link
        href="/insights"
        className="w-fit text-sm text-muted no-underline hover:text-foreground"
      >
        ← Insights
      </Link>
      <Card className="gap-4 p-6 md:p-8">
        <p className="text-6xl font-semibold tracking-tight text-accent tabular-nums md:text-7xl">
          {fact.figure}
        </p>
        <p className="text-xl leading-relaxed md:text-2xl">{fact.text}</p>
        <p className="text-sm text-muted">
          Based on {fact.sites} websites scanned by DataDeal. The figure updates
          with every scan.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <ShareFact path={path} title={`${fact.figure} ${fact.text}`} />
          <Link
            href={fact.href}
            className={buttonVariants({ variant: "ghost" })}
          >
            See the figures
          </Link>
        </div>
      </Card>
      <figure className="grid gap-2">
        {/* The picture that shows when the link is shared. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={path + "/image"}
          alt={`${fact.figure} ${fact.text}`}
          width={1200}
          height={630}
          className="h-auto w-full rounded-2xl"
        />
        <figcaption className="text-xs text-muted">
          The picture shown when you share this page.
        </figcaption>
      </figure>
    </article>
  );
}
