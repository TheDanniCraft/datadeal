import Link from "next/link";
import { Card } from "@heroui/react/card";
import type { InsightFact } from "../../lib/insight-facts";
import { factPath } from "../../lib/insight-fact-data";

const link =
  "text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current";

/**
 * Short, checkable statements about the scanned sites. Each has its own
 * page with a picture for sharing.
 */
export function FactCards({ facts }: { facts: InsightFact[] }) {
  return (
    <ul className="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map((fact) => (
        <li key={fact.key} className="grid">
          <Card className="h-full gap-2 p-5">
            <p className="text-3xl font-semibold tracking-tight text-accent tabular-nums">
              {fact.figure}
            </p>
            <p className="text-sm leading-relaxed">{fact.text}</p>
            <p className="mt-auto flex flex-wrap items-center gap-x-2 pt-1 text-xs text-muted">
              Based on {fact.sites} sites ·
              <Link href={fact.href} className={link}>
                See the figures
              </Link>
              ·
              <Link
                href={factPath(fact.key)}
                className={link}
                aria-label={`Share: ${fact.figure} ${fact.text}`}
              >
                Share
              </Link>
            </p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
