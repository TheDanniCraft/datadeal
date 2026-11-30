import { Card } from "@heroui/react/card";
import { Chip } from "@heroui/react/chip";
import { flagStake } from "@datadeal/database";
import { blockedScanPoints } from "@datadeal/database";

/** How "Report a problem" works: why it holds points, and what happens next. */
export function ReportingPage() {
  const back = flagStake + blockedScanPoints;
  return (
    <article className="mx-auto max-w-3xl space-y-9 py-10 md:py-16">
      <header className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
          How reporting works
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          If a report looks wrong, tell us. A moderator checks it, and
          visitors&apos; browsers measure the site again.
        </p>
      </header>
      <div className="max-w-prose space-y-10 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-3">
        <section aria-labelledby="stake">
          <h2 id="stake">Why reporting costs {flagStake} points</h2>
          <p>
            When you&apos;re signed in, sending a report deducts {flagStake}{" "}
            points from your balance. We hold them until a moderator decides.
            Honest reports get them back with a bonus; spam costs the points.
            That keeps the queue short, so real problems are fixed faster.
          </p>
        </section>
        <section aria-labelledby="examples" className="grid gap-4">
          <h2 id="examples">Two examples</h2>
          <Card>
            <Card.Header className="flex-row items-center justify-between gap-3">
              <Card.Title>The report was wrong</Card.Title>
              <Chip color="success" variant="soft" size="sm">
                {`+${back} points`}
              </Chip>
            </Card.Header>
            <Card.Content>
              You report that a site sets tracking cookies the report missed. A
              moderator confirms it. You get your {flagStake} points back plus{" "}
              {blockedScanPoints} as thanks: {back} points in total.
            </Card.Content>
          </Card>
          <Card>
            <Card.Header className="flex-row items-center justify-between gap-3">
              <Card.Title>The report was right</Card.Title>
              <Chip color="danger" variant="soft" size="sm">
                {`−${flagStake} points`}
              </Chip>
            </Card.Header>
            <Card.Content>
              You report a site to push its score up or down, or send spam. The
              moderator finds the report correct. We keep the {flagStake} points
              to discourage spam.
            </Card.Content>
          </Card>
        </section>
        <section aria-labelledby="account">
          <h2 id="account">Why reporting needs an account</h2>
          <p>
            Every report puts {flagStake} points at stake. That keeps reports
            honest: a wrong report costs the reporter, a right one pays back
            more. Without an account there is nothing at stake, and limits per
            network are easy to get around, so you need to sign in and hold the
            points to report.
          </p>
        </section>
        <section aria-labelledby="next">
          <h2 id="next">What happens next</h2>
          <p>
            Several reports, or one from a trusted reporter, put the report in
            front of a moderator, who can confirm it, have it measured again or
            take it down. If a report is just old, use Rescan on the report
            instead.
          </p>
        </section>
      </div>
    </article>
  );
}
