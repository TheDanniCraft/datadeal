import { Card } from "@heroui/react/card";
import {
  developerBasicReportCost,
  developerFullReportCost,
  developerLiveCachedCost,
  developerLiveScanCost,
} from "../../lib/developer-token";

function cost(amount: number | null) {
  return amount === null
    ? "Unavailable"
    : amount.toLocaleString("en") + (amount === 1 ? " point" : " points");
}
export function ApiRates() {
  return (
    <dl className="grid w-full grid-cols-2 gap-3 md:grid-cols-4">
      {[
        ["Basic report", cost(developerBasicReportCost)],
        ["Full report", cost(developerFullReportCost)],
        ["Live scan", cost(developerLiveScanCost)],
        ["Live, scanned within the hour", cost(developerLiveCachedCost)],
      ].map(([name, value]) => (
        <div key={name}>
          <dt className="text-sm text-muted">{name}</dt>
          <dd className="mt-1 font-semibold md:text-xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function ApiExample() {
  return (
    <Card variant="secondary" className="min-w-0 p-5">
      <Card.Header>
        <Card.Title>Read a site's basic report</Card.Title>
      </Card.Header>
      <Card.Content>
        <pre className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
          <code>
            {
              'curl "https://datadeal.app/api/v1/developer/reports/example.org" \\\n  -H "Authorization: Bearer $DATADEAL_TOKEN"'
            }
          </code>
        </pre>
      </Card.Content>
    </Card>
  );
}
