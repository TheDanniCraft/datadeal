import Link from "next/link";
import { OnThisPage, PageHeader } from "../page-header";
import { textLink } from "../../lib/link-style";

const sections = [
  ["why", "Why DataDeal exists"],
  ["rules", "How we judge a site"],
  ["ads", "Yes, we show ads"],
  ["money", "What it costs and who pays"],
  ["you", "What we know about you"],
  ["who", "Who is behind it"],
] as const;

/** Who runs DataDeal, what it stands for and how it is paid for. */
export function AboutPage() {
  return (
    <article className="space-y-10 py-10 md:space-y-12 md:py-16">
      <PageHeader title="About DataDeal">
        Every website makes a deal with your data. DataDeal shows you that deal
        before you sign up, with the evidence to check it yourself.
      </PageHeader>
      <div className="grid gap-12 md:grid-cols-[12rem_minmax(0,1fr)] lg:gap-20">
        <OnThisPage label="About topics" sections={sections} />
        <div className="max-w-prose space-y-10 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-3 [&_section]:scroll-mt-6 [&_ul]:mt-3">
          <section aria-labelledby="why">
            <h2 id="why">Why DataDeal exists</h2>
            <p>
              Most of us click “Accept” on cookie banners and agree to privacy
              policies we never read. That isn’t laziness: a policy is long,
              vague and written by lawyers, and what a site really does happens
              in your browser where you can’t see it. So you either trust the
              site or you don’t, without anything to go on.
            </p>
            <p>
              DataDeal does the check once, in public. We visit a site the way a
              new visitor would, record what it does with your browser, read
              what its policy promises and publish both side by side. Anyone can
              look it up, for free.
            </p>
          </section>

          <section aria-labelledby="rules">
            <h2 id="rules">How we judge a site</h2>
            <p>
              Two restaurants can both have a kitchen, staff and a menu. That
              doesn’t make them equally healthy; what counts is what goes into
              the food. A privacy rating works the same way. A site doesn’t earn
              points for having a privacy policy or a cookie banner. It loses
              points for what it actually hands out, and to whom.
            </p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Ingredients, not labels.</strong> A login cookie costs
                nothing. An advertising ID sent to a company that builds
                profiles costs a lot.
              </li>
              <li>
                <strong>The visit most people get.</strong> The headline score
                rates the visit after “Accept all”, because that is what most
                visitors end up with.
              </li>
              <li>
                <strong>The same rules for everyone.</strong> No site can pay
                for a better rating, and nothing we earn depends on a score.
              </li>
              <li>
                <strong>No claim without evidence.</strong> Every finding links
                to what the browser recorded or the passage in the policy.
              </li>
            </ul>
            <p>
              <Link className={textLink} href="/methodology">
                Read the full scoring rules
              </Link>
            </p>
          </section>

          <section aria-labelledby="ads">
            <h2 id="ads">Yes, we show ads</h2>
            <p>
              A privacy site with ads sounds like a contradiction, and we’d
              rather say it plainly than hide it. Free reports and articles can
              show Google AdSense ads. Those ads use cookies and connect to
              Google, which is exactly the kind of thing our reports point out
              on other sites.
            </p>
            <p>We decided to do it anyway, with rules we hold ourselves to:</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                In the EU, the UK and Switzerland, Google’s consent message asks
                you first. Say no and you get only non-personalised ads.
              </li>
              <li>
                Ads never decide what you can read. The score, the verdict, the
                key findings and every source stay free.
              </li>
              <li>
                Ads never touch a rating. Advertisers can’t buy one, and a site
                running ads with us is rated like every other site.
              </li>
              <li>
                Pro removes every ad. If you’d rather pay than be shown ads,
                that option is always there.
              </li>
            </ul>
            <p>
              We hold ourselves to our own rules: DataDeal scans its own site
              like any other, and our ads cost us points there.{" "}
              <Link className={textLink} href="/report/datadeal.app">
                See DataDeal’s own report
              </Link>
            </p>
          </section>

          <section aria-labelledby="money">
            <h2 id="money">What it costs and who pays</h2>
            <p>
              Every report needs a real browser on a server visiting a site
              several times, an AI model reading its policy and its findings,
              and storage for the evidence. That costs money for every single
              scan, whether anyone pays or not.
            </p>
            <p>There are two ways DataDeal is paid for:</p>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                <strong>Ads on free reports and articles</strong>, for everyone
                who doesn’t pay. They keep the reports free to read.
              </li>
              <li>
                <strong>Pro</strong>, for people who use DataDeal often. Pro
                removes every ad, opens every advanced report and watches the
                sites you care about, with an email when they change.
              </li>
            </ul>
            <p>
              If DataDeal ever earns enough from Pro, ads can go. Until then,
              they’re how a free privacy check stays free.{" "}
              <Link className={textLink} href="/advertising-disclosure">
                Advertising disclosure
              </Link>{" "}
              ·{" "}
              <Link className={textLink} href="/pricing">
                Plans
              </Link>
            </p>
          </section>

          <section aria-labelledby="you">
            <h2 id="you">What we know about you</h2>
            <p>
              You don’t need an account to read a report. When you look up a
              site, we receive its domain. To count visits we use Umami, loaded
              from our own domain, without a session recorder or heatmaps, and
              it doesn’t count you when your browser sends Do Not Track or
              Global Privacy Control.{" "}
              <Link className={textLink} href="/privacy">
                Privacy policy
              </Link>
            </p>
          </section>

          <section aria-labelledby="who">
            <h2 id="who">Who is behind it</h2>
            <p>
              DataDeal is built and run by one independent developer in Germany,{" "}
              <Link className={textLink} href="/authors/thedannicraft">
                TheDanniCraft
              </Link>
              . Nobody can buy a say in the ratings. The scans run on a server
              in the EU, and{" "}
              <a
                className={textLink}
                href="https://github.com/TheDanniCraft/datadeal"
                rel="noopener noreferrer"
                target="_blank"
              >
                the code is public on GitHub
              </a>
              , so you can see exactly how a score comes about.
            </p>
            <p>
              Think a report is wrong? Tell us, and a person checks it.{" "}
              <Link className={textLink} href="/reporting">
                How reporting works
              </Link>{" "}
              ·{" "}
              <Link className={textLink} href="/imprint">
                Contact
              </Link>
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
