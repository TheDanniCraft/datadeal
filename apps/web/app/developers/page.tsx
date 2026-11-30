import Link from "next/link";
import { AccountLink, AccountIcon } from "../account/account-ui";
import { ApiExample, ApiRates } from "./api-reference";
import { Chip } from "@heroui/react/chip";
import { Separator } from "@heroui/react/separator";
import { developerApiPreview } from "../../lib/developer-token";
import { localPointsEnabled } from "../../lib/local-reward";

export const metadata = {
  title: "Developer API documentation",
  description:
    "Authenticate, read privacy reports, and request scans with the DataDeal developer API.",
};
export const dynamic = "force-dynamic";
const endpoints = [
  [
    "GET",
    "/reports/:domain",
    "reports:read",
    "Read the latest published report. By default you get the basic report: the score, verdict, summary and key findings. Add ?detail=full for the full report as well: every recorded visit, the cookie banner check, fingerprinting, policy sections, evidence and the score for each cookie choice. A domain without a report returns 404 and costs nothing.",
  ],
  [
    "POST",
    "/live/:domain",
    "scans:request",
    'Get the site as it is now. If it was scanned within the last hour, the full report comes back at once (HTTP 200, status "cached") at the lower price. Otherwise a fresh scan is queued (HTTP 202, status "queued") with a scan ID and a Location header for checking progress.',
  ],
  [
    "GET",
    "/scans/status/:id",
    "scans:request",
    "Check a live scan by ID: the points charged and refunded, and once it is done, its full report. Status checks are free, and so is the report of a scan you paid for.",
  ],
] as const;
export default function DevelopersPage() {
  // The API only answers where the preview is switched on (local development).
  const open = developerApiPreview;
  return (
    <article className="mx-auto max-w-5xl space-y-8 py-8 md:py-16">
      <header className="max-w-prose space-y-4">
        <span className="grid size-12 place-items-center rounded-xl bg-accent-soft">
          <AccountIcon name="docs" />
        </span>
        <h1 className="flex flex-wrap items-center gap-3 text-4xl font-semibold tracking-tight md:text-5xl">
          API documentation
          {!open && (
            <Chip size="sm" variant="soft" color="warning">
              Preview
            </Chip>
          )}
        </h1>
        <p>
          Read a website’s privacy report or send a domain through the same scan
          queue DataDeal uses on the web.
          {!open &&
            " The API is in preview and not open to requests yet; this page describes how it will work."}
        </p>
      </header>
      <div className="grid items-start gap-8 md:grid-cols-[12rem_minmax(0,1fr)]">
        <nav
          aria-label="On this page"
          className="grid grid-cols-2 gap-3 text-sm md:sticky md:top-5 md:grid-cols-1"
        >
          <a href="#authentication">Authentication</a>
          <a href="#usage">Usage and points</a>
          <a href="#endpoints">Endpoints</a>
          <a href="#errors">Errors and retries</a>
        </nav>
        <div className="min-w-0 space-y-10 wrap-anywhere [&_section]:space-y-4">
          <section id="authentication">
            <h2 className="text-xl font-semibold tracking-tight">
              Authentication
            </h2>
            <p>
              Create a named token in your developer account and copy it when it
              appears. Choose <code>reports:read</code> for reports or{" "}
              <code>scans:request</code> for scan requests and status.
            </p>
            <AccountLink href="/account/developer" secondary>
              Manage API tokens
            </AccountLink>
            <p>Send the token in the Authorization header.</p>
            <ApiExample />
          </section>
          <section id="usage">
            <h2 className="text-xl font-semibold tracking-tight">
              Usage and points
            </h2>
            <ApiRates />
            <p>
              Requests are paid with points, the same points that open reports
              on the site.
              {open &&
                (localPointsEnabled()
                  ? " Buy a pack or earn them by flying the paper plane."
                  : " Buy a pack on your Points page.")}{" "}
              Every response says what it cost in the{" "}
              <code>DataDeal-Points-Charged</code> header. Like prompt caching,
              a live request is cheaper when the site was scanned within the
              hour. Failed or unusable scans are refunded automatically, and a
              retry with the same <code>Idempotency-Key</code> isn&apos;t
              charged twice.
            </p>
          </section>
          <section id="endpoints">
            <h2 className="text-xl font-semibold tracking-tight">Endpoints</h2>
            <p>
              Base path <code>/api/v1/developer</code>
            </p>
            {endpoints.map(([verb, path, scope, description]) => (
              <div className="space-y-2" key={verb + path}>
                <Separator className="mb-2" />
                <h3 className="flex items-center gap-3 text-lg font-semibold">
                  <Chip size="sm">{verb}</Chip>
                  <code>{path}</code>
                </h3>
                <p>{description}</p>
                <small>
                  Token scope <code>{scope}</code>
                </small>
              </div>
            ))}
          </section>
          <section id="errors">
            <h2 className="text-xl font-semibold tracking-tight">
              Errors and retries
            </h2>
            <p>
              Send an <code>Idempotency-Key</code> with each live request, and
              optionally with report reads. Use 1–160 letters, digits, periods,
              underscores, colons or hyphens. Retry the same request with the
              same key to get the same response without a second charge.
            </p>
            <dl className="divide-y divide-separator">
              {[
                ["401 / 403", "Check the token and its scope."],
                [
                  "402",
                  "The account has too few points. The response names the points required.",
                ],
                [
                  "409",
                  "Check whether the key was used for another request or a scan is already running.",
                ],
                [
                  "429",
                  "Wait for the Retry-After interval. Each token allows up to 60 requests per minute.",
                ],
                [
                  "503",
                  "The operation is temporarily unavailable. Retry later using the same key.",
                ],
              ].map(([code, msg]) => (
                <div
                  key={code}
                  className="grid grid-cols-[5rem_1fr] gap-3 py-3"
                >
                  <dt>{code}</dt>
                  <dd>{msg}</dd>
                </div>
              ))}
            </dl>
            <Link
              className="text-link underline decoration-muted/50 underline-offset-4 hover:decoration-current"
              href="/account/developer"
            >
              Open developer account
            </Link>
          </section>
        </div>
      </div>
    </article>
  );
}
