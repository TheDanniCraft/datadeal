import Link from "next/link";
import { Card } from "@heroui/react/card";
import { buttonVariants } from "@heroui/styles";
import type { InsightFact } from "../../lib/insight-facts";
import { factPath } from "../../lib/insight-fact-data";
import { ReportIcon } from "../report/[domain]/report-icon";

const action = buttonVariants({ size: "sm", variant: "ghost" });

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
            <p className="text-xs text-muted">Based on {fact.sites} sites</p>
            <Card.Footer className="-ms-3 mt-auto flex flex-wrap gap-1">
              <Link href={fact.href} className={action}>
                See the figures
              </Link>
              <Link
                href={factPath(fact.key)}
                className={action}
                aria-label={`Share: ${fact.figure} ${fact.text}`}
              >
                <ReportIcon name="share" />
                Share
              </Link>
            </Card.Footer>
          </Card>
        </li>
      ))}
    </ul>
  );
}
