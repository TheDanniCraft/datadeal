import Link from "next/link";
import { OnThisPage, PageHeader } from "../page-header";
import { textLink } from "../../lib/link-style";

const sections = [
  ["terms", "The terms on a report"],
  ["score", "Reading the score"],
  ["visits", "The three visits"],
  ["ids", "Cookies, storage and IDs"],
  ["companies", "Connections and companies"],
  ["hosting", "Hosting outside the EU"],
  ["disagree", "When policy and visit disagree"],
  ["limits", "What a scan can’t see"],
  ["you", "What you can do"],
] as const;

/** A guide to what the findings in a report mean. */
export function LearnPage() {
  return (
    <article className="space-y-10 py-10 md:space-y-12 md:py-16">
      <PageHeader title="Understand privacy findings">
        A first-party claim describes what the operator says. A technical
        observation describes what the scanner saw within a specific scenario.
        This guide explains how to read both.
      </PageHeader>
      <div className="grid gap-12 md:grid-cols-[12rem_minmax(0,1fr)] lg:gap-20">
        <OnThisPage label="Guide topics" sections={sections} />
        <div className="max-w-prose space-y-10 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-3 [&_section]:scroll-mt-6 [&_ul]:mt-3">
          <section aria-labelledby="terms">
            <h2 id="terms">The terms on a report</h2>
            <dl className="mt-3 divide-y divide-border [&>div]:grid [&>div]:gap-2 [&>div]:py-5 md:[&>div]:grid-cols-[1fr_2.5fr] [&_dt]:font-semibold">
              <div>
                <dt>Browser observation</dt>
                <dd>
                  Read which page and consent choice were tested. A connection
                  identifies a destination. Its contents can remain unknown.
                </dd>
              </div>
              <div>
                <dt>Policy disclosure</dt>
                <dd>
                  Open the cited passage to see what the operator describes
                  collecting and when a provider gets involved.
                </dd>
              </div>
              <div>
                <dt>Coverage</dt>
                <dd>
                  An unavailable consent control or incomplete visit limits what
                  DataDeal can verify.
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="score">
            <h2 id="score">Reading the score</h2>
            <p>
              Every site starts at 100 and loses points for each cookie, stored
              value and connection, depending on who receives it and why. The
              largest cost counts in full; everything else adds less. The
              headline score rates the visit after you accept all cookies, or
              the only visit when a site offers no choice, because that is what
              most people end up with.
            </p>
            <p>
              Scores fall into six bands, from Excellent to Critical. A site
              with too little verified evidence stays unrated rather than
              getting a number we can’t back up.{" "}
              <Link className={textLink} href="/methodology">
                Read the scoring rules
              </Link>
            </p>
          </section>

          <section aria-labelledby="visits">
            <h2 id="visits">The three visits</h2>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Before you choose:</strong> what the site does the
                moment it loads.
              </li>
              <li>
                <strong>After “Reject all”:</strong> what still happens when you
                say no. Anything here beyond what the site needs to work is a
                red flag.
              </li>
              <li>
                <strong>After “Accept all”:</strong> the full picture of who
                gets your data.
              </li>
            </ul>
            <p>
              Comparing them shows whether a cookie banner actually changes
              anything.
            </p>
          </section>

          <section aria-labelledby="ids">
            <h2 id="ids">Cookies, storage and IDs</h2>
            <p>
              A cookie or stored value is harmless when it keeps you logged in
              or remembers your cart. It becomes a concern when it holds an ID
              that follows you. An advertising ID lets ad companies recognise
              you across sites; an analytics ID lets a measurement company count
              your visits over time. A report shows which kind each one is and
              who can read it.
            </p>
          </section>

          <section aria-labelledby="companies">
            <h2 id="companies">Connections and companies</h2>
            <p>
              Loading a page often makes your browser contact dozens of other
              servers. Each one learns at least your IP address, the page you
              are on and your browser. DataDeal groups these servers by the
              company behind them, so all of Google’s domains count as Google,
              and shows what each is used for: needed, analytics or advertising.{" "}
              <Link className={textLink} href="/data-flow">
                See the data flow
              </Link>
            </p>
          </section>

          <section aria-labelledby="hosting">
            <h2 id="hosting">Hosting outside the EU</h2>
            <p>
              Many sites run on American cloud and CDN providers. Even when the
              website is European, your requests then pass through servers of a
              company that US law can oblige to hand over data. That is why a
              report shows where a site is hosted and the score counts it.
            </p>
          </section>

          <section aria-labelledby="disagree">
            <h2 id="disagree">When the policy and the visit disagree</h2>
            <p>
              A policy describes what a company says it does; a scan shows what
              a browser can see. They can differ in both directions. A policy
              may name partners we never saw, because they may only be used
              after you log in. A scan may show trackers the policy never
              mentions. Both are worth knowing, and the report marks which is
              which.
            </p>
          </section>

          <section aria-labelledby="limits">
            <h2 id="limits">What a scan can’t see</h2>
            <p>
              We only see the public homepage in a browser. What happens after
              you log in, inside an app, or on the company’s own servers later
              is outside what any browser visit can observe. Reports say when a
              visit was incomplete, and the score moves toward the middle when
              we couldn’t test everything.
            </p>
          </section>

          <section aria-labelledby="you">
            <h2 id="you">What you can do</h2>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                Use “Reject all” where a site offers it, and check the report to
                see whether it helps.
              </li>
              <li>
                Prefer well-rated sites for services you sign up to and trust
                with your email address.
              </li>
              <li>
                Watch a site with Pro to get an email when its behaviour or
                policy changes.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </article>
  );
}
