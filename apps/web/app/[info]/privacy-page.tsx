import Link from "next/link";
import { PrivacySettingsLink } from "../../lib/ads/privacy-settings";
import { buttonVariants } from "@heroui/styles/components/button";
import { operator } from "@datadeal/config";
import { rewardedAdUnit } from "../../lib/local-reward";
import { newsletterOpen } from "../../lib/newsletter";
import { umamiConfig } from "../../lib/umami";
import { OnThisPage, PageHeader } from "../page-header";
import { link, textLink } from "../../lib/link-style";

const sections = [
  ["reports", "Reports and ads"],
  ["scans", "Website scans"],
  ["account", "Your account"],
  ["newsletter", "Newsletter"],
  ["payments", "Payments and points"],
  ["extension", "Browser extension"],
  ["cookies", "Cookies and similar technologies"],
  ["contact", "Controller and contact"],
] as const;

export function PrivacyPage() {
  const measured = Boolean(umamiConfig());
  const rewardedAds = Boolean(rewardedAdUnit());
  const newsletter = newsletterOpen();
  return (
    <article className="space-y-10 py-10 md:space-y-12 md:py-16">
      <PageHeader title="Privacy at DataDeal">
        You can read a privacy report without an account. When you look up a
        website, DataDeal receives its domain. Signing in, allowing ads and
        paying for Pro each involve different information.
      </PageHeader>
      <div className="grid gap-12 md:grid-cols-[12rem_minmax(0,1fr)] lg:gap-20">
        <OnThisPage
          label="Privacy topics"
          sections={sections.filter(
            ([id]) => newsletter || id !== "newsletter",
          )}
        />
        <div className="max-w-prose space-y-10 leading-relaxed [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-3 [&_section]:scroll-mt-6">
          <section aria-labelledby="reports">
            <h2 id="reports">Reports and ads</h2>
            <p>
              If you don’t have Pro, free reports can show Google AdSense ads.
              Loading them connects your browser to Google, which receives
              technical information such as your IP address and may use cookies.
              Google and its advertising partners, as third parties, may place
              and read cookies in your browser and use web beacons or your IP
              address to collect information from the ads served here. Google
              explains{" "}
              <a
                className={textLink}
                href="https://policies.google.com/technologies/partner-sites"
                rel="noopener noreferrer"
                target="_blank"
              >
                how it uses information from sites that use its services
              </a>
              . Signed-in Pro members read reports without Google ad scripts.
            </p>
            <p>
              In the EEA, the UK and Switzerland, Google’s certified consent
              message (IAB TCF) asks whether ads may use cookies or personal
              data. Without consent, Google shows only limited, non-personalized
              ads. Google stores your choice, and you can change it any time in
              Privacy settings. If you decline, you can still read the score,
              findings and sources.
            </p>
            {measured && (
              <p>
                Our self-hosted Umami service counts visits to public page types
                without cookies or local storage. Its script and counting
                requests go through datadeal.app, and all report domains appear
                as one category. Umami receives your IP address and browser
                information with each request. We omit page titles, search
                terms, referring pages and account activity, and record no
                sessions, clicks or heatmaps. With Global Privacy Control or Do
                Not Track on, your browser isn’t counted.
              </p>
            )}
            {rewardedAds && (
              <p>
                Rewarded ads come from Google Ad Manager. Google loads one only
                after you choose to watch it and only if you agreed to ads in
                the consent message. We give Google a random reference for the
                reward you chose. When you finish the ad, Google’s server sends
                us that reference with the ad unit, the time and a transaction
                number, so we can credit the reward. We don’t send Google your
                email address or account ID.
              </p>
            )}
            <p>
              {!rewardedAds && "Rewarded ads for points are not live yet. "}A
              guest unlock uses a cookie to give this browser access to one
              domain for 24 hours. If you request a sign-in link from this
              browser during that time, opening the link saves eligible unlocked
              scans to your account.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <PrivacySettingsLink
                hideWithoutAds
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              />
              <Link className={link} href="/advertising-disclosure">
                How ads work
              </Link>
            </div>
          </section>
          <section aria-labelledby="scans">
            <h2 id="scans">Website scans</h2>
            <p>
              When you request a scan, we queue the domain. To limit repeated
              requests we use the domain, your account ID if signed in, and
              rotating codes derived from an IP address when available. The
              scanner visits public pages in its own browser. It records
              destinations, cookie and storage observations, and excerpts from
              public policies.
            </p>
            <p>
              We send selected public policy text and browser measurements to
              Anthropic (Claude API) to explain the findings. For example, the
              analysis can identify that a request field resembled an email
              address. The browser evidence sent for analysis excludes the
              address itself, raw request bodies and cookie values.
            </p>
            <p>
              We publish reports and cited evidence by domain and keep earlier
              scans for comparison. Downloadable capture records, where
              available, expire after 30 days. The published reports have a
              separate history.
            </p>
            <p>
              When you report a problem with a report, we store the reason, your
              note and your account ID. Moderators see the reports; they are not
              published.
            </p>
          </section>
          <section aria-labelledby="account">
            <h2 id="account">Your account</h2>
            <p>
              We use your email address to send a one-time sign-in link. Our
              self-hosted mail service delivers it through Amazon Simple Email
              Service (Amazon Web Services), which receives the address and the
              email. The link expires in 10 minutes. A session cookie keeps you
              signed in. Session records include dates and may include your IP
              address and browser information.
            </p>
            <p>
              Your account stores the features you use, including saved sites,
              privacy preferences and reward activity. In account settings you
              can download your data or request deletion by email. Confirming
              deletion closes your DataDeal account and ends its Pro
              subscriptions.
            </p>
            <p>
              <Link className={link} href="/account">
                Open account settings
              </Link>
            </p>
          </section>
          {newsletter && (
            <section aria-labelledby="newsletter">
              <h2 id="newsletter">Newsletter</h2>
              <p>
                If you sign up for new articles by email, we store your email
                address in our self-hosted mail service, which delivers through
                Amazon Simple Email Service. You get mail only after you confirm
                the address. The legal basis is your consent (Art. 6(1)(a)
                GDPR).
              </p>
              <p>
                So that programs can’t sign up strangers, Cloudflare Turnstile
                checks the form. It loads only when you start to fill it in, and
                then receives your IP address and technical details about your
                browser. The legal basis is our interest in preventing abuse
                (Art. 6(1)(f) GDPR). Cloudflare describes this in its{" "}
                <a
                  className={textLink}
                  href="https://www.cloudflare.com/turnstile-privacy-policy/"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Turnstile privacy addendum
                </a>
                .
              </p>
              <p>
                When you open a mail, your mail program may load its pictures
                from our website, which then receives an IP address as on any
                visit. Every reader gets the same pictures and links, so we
                don’t learn from them who opened a mail.
              </p>
              <p>
                Every mail has a link to unsubscribe. We then keep the address
                marked as unsubscribed, so that it doesn’t get mail again by
                mistake. To have it deleted, write to us.
              </p>
            </section>
          )}
          <section aria-labelledby="payments">
            <h2 id="payments">Payments and points</h2>
            <p>
              When you start checkout for Pro or a point pack, DataDeal sends
              Creem your account email, account ID, selected product and a
              purchase reference. You enter payment details on Creem’s checkout
              page. Creem sends payment, refund and subscription updates to
              DataDeal so we can match a receipt to your account, grant access
              or points and track renewals.
            </p>
            <p>
              DataDeal keeps your point balance and a ledger of each change:
              packs bought or refunded, reports unlocked, queue skips, watched
              site checks and Developer API requests. Earlier API credit records
              are kept for history. DataDeal stores a hash of each developer
              token and lets you revoke it.
            </p>
            <p>
              When you watch a rewarded ad or fly the paper plane, we record the
              offer, the report or website it belongs to, whether the ad
              finished and the points paid. A guest’s ad can pay for one scan of
              a website; we delete that record within about two days. To stop
              the same browser from repeating an offer, we set a random
              identifier cookie for 30 days and store only a keyed hash of it. A
              guest unlock sets a cookie that opens that report in this browser
              for 24 hours.
            </p>
          </section>
          <section aria-labelledby="extension">
            <h2 id="extension">Browser extension</h2>
            <p>
              Opening the extension sends the current site’s domain to DataDeal
              for a rating. The lookup omits cookies, page paths, query strings
              and form entries. A separate signed-in request retrieves your
              account preferences without including the site’s domain.
            </p>
            <p>
              If you enable automatic ratings for a site, the extension saves
              that choice on your device and checks the domain when you visit.
              It can show the score on the toolbar and near sign-in,
              registration or checkout forms. Turn automatic ratings off in the
              extension popup at any time.
            </p>
            <p>
              To show a site&rsquo;s score on the toolbar icon, the extension
              downloads the list of published ratings every few hours and
              matches the open tab against it on your device. The sites you
              visit are not sent to DataDeal for this.
            </p>
            <p>
              If you turn on work mode, your browser measures sites from
              DataDeal&rsquo;s scan queue in a separate scan window or
              container, with its own empty cookie jar. DataDeal stores the
              results with your account, a random identifier for this
              browser&rsquo;s extension, and a keyed hash of your network range.
              Your IP address itself is not stored. Results are compared with
              other measurements to check their reliability and prevent abuse;
              unreliable results earn no points. Turning work mode off revokes
              the browser&rsquo;s identifier.
            </p>
          </section>
          <section aria-labelledby="cookies">
            <h2 id="cookies">Cookies and similar technologies</h2>
            <p>
              DataDeal sets only the cookies it needs to work. Ad cookies come
              from Google and depend on your choice in its consent message.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <code>better-auth.session_token</code> (on HTTPS with the{" "}
                <code>__Secure-</code> prefix): keeps you signed in after you
                open a sign-in link. Removed when you sign out or the session
                ends.
              </li>
              <li>
                <code>dd-test-reward-…</code>: opens one unlocked report in this
                browser for 24 hours after a guest unlock.
              </li>
              <li>
                <code>dd-reward-browser</code>: a random identifier, kept for 30
                days, so the same browser can’t repeat a rewarded offer. We
                store only a keyed hash of it.
              </li>
              <li>
                <code>FCCDCF</code> and <code>FCNEC</code>: set by Google’s
                consent message to remember your ad choice, on pages that show
                ads.
              </li>
              <li>
                Google ad cookies (such as <code>__gads</code>,{" "}
                <code>__gpi</code> and <code>__eoi</code>): only when you agree
                in the consent message. Without consent Google shows limited
                ads.
              </li>
            </ul>
            <p>
              Dismissing the ad notice on a report saves that choice in this
              tab’s session storage. Umami stores nothing in your browser.
              Signed-in Pro members load no Google ad scripts.
            </p>
            <div className="mt-3">
              <PrivacySettingsLink hideWithoutAds className={link} />
            </div>
          </section>
          <section aria-labelledby="contact">
            <h2 id="contact">Controller and contact</h2>
            <p>
              The controller responsible for DataDeal is {operator.name},{" "}
              {operator.street}, {operator.postalCode} {operator.city},{" "}
              {operator.country}.
            </p>
            <p>
              For questions about how we handle your data, or to exercise your
              rights to access, correction, deletion, restriction, portability
              or objection, email{" "}
              <a className={textLink} href={"mailto:" + operator.email}>
                {operator.email}
              </a>
              . You can also complain to a data protection supervisory
              authority.{" "}
              <Link className={textLink} href="/imprint">
                Imprint
              </Link>
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
