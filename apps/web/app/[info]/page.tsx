import type { Metadata } from "next";
import Link from "next/link";
import { cardVariants } from "@heroui/styles";
import { notFound, redirect } from "next/navigation";
import { MethodologyPage } from "./methodology-page";
import { PrivacyPage } from "./privacy-page";
import { ImprintPage } from "./imprint-page";
import { ReportingPage } from "./reporting-page";
import { LearnPage } from "./learn-page";
import { AboutPage } from "./about-page";
import { getPricing } from "@datadeal/config";
import { PrivacySettingsLink } from "../../lib/ads/privacy-settings";
import { AdvertisingFaq, AdvertisingPrivacyHelp } from "./advertising-faq";
import { database } from "../../lib/reports";
import { auth } from "../../lib/auth";
import { billingConfig } from "../../lib/billing";
import { proPlansPath } from "../../lib/checkout-return";
import { PricingPlans } from "./pricing-plans";
import { PointsPricing } from "./points-pricing";
import { PageHeader } from "../page-header";
import { pointsEnabled, rewardedAdUnit } from "../../lib/local-reward";
import { developerApiPreview } from "../../lib/developer-token";
import {
  defaultReportPointCost,
  flightCap,
} from "@datadeal/contracts/paper-plane";
import { link, textLink } from "../../lib/link-style";
import { pageMetadata } from "../../lib/page-metadata";

const pages = {
  methodology: [
    "Scoring methodology",
    "DataDeal uses the same scoring rules for every site and links each finding to its source.",
  ],
  learn: [
    "Understand privacy findings",
    "A first-party claim describes what the operator says. A technical observation describes what the scanner saw within a specific scenario.",
  ],
  pricing: [
    "DataDeal plans",
    "Get the essentials for free. Choose Pro for deeper reports and ad-free browsing.",
  ],
  terms: [
    "Terms",
    "DataDeal offers informational research to help you assess privacy practices. Website behavior and policies can change.",
  ],
  "advertising-disclosure": [
    "Advertising disclosure",
    "Labeled ads and DataDeal Pro help fund privacy reports.",
  ],
} as const;

/** Title and description for search results, one pair per page. */
const search: Record<string, [title: string, description: string]> = {
  methodology: [
    "How DataDeal rates website privacy",
    "How a DataDeal privacy score is calculated: what the scanner measures, what each finding costs and what it can't test.",
  ],
  learn: [
    "How to read a privacy report",
    "What cookies, trackers, advertising IDs and consent banners mean, and how to read the findings in a DataDeal report.",
  ],
  pricing: [
    "Plans and prices",
    "Privacy ratings and key findings are free. Compare DataDeal Free, Pro and points for advanced reports.",
  ],
  terms: [
    "Terms",
    "The terms for using DataDeal: what reports can and can’t tell you, how points and Pro work, and what we ask of you.",
  ],
  "advertising-disclosure": [
    "Advertising disclosure",
    "Where ads appear on DataDeal, what stays free to read and how to control ad privacy settings.",
  ],
  privacy: [
    "Privacy policy",
    "What data DataDeal processes, why, for how long and which rights you have.",
  ],
  imprint: [
    "Imprint",
    "Who is responsible for DataDeal and how to reach us: provider information and contact as required by German law.",
  ],
  about: [
    "About DataDeal",
    "Who runs DataDeal, how it judges websites, and why a privacy site shows ads: what it costs and who pays for it.",
  ],
  reporting: [
    "How reporting works",
    "Report a wrong privacy rating: what happens next, what it costs and what you get back.",
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ info: string }>;
}): Promise<Metadata> {
  const { info } = await params;
  if (!Object.hasOwn(search, info)) return {};
  const [title, description] = search[info];
  return pageMetadata({ path: `/${info}`, title, description });
}

export default async function InfoPage({
  params,
}: {
  params: Promise<{ info: string }>;
}) {
  const { info } = await params;
  if (info === "explore" || info === "history") redirect("/#recent-reports");
  if (info === "privacy") return <PrivacyPage />;
  if (info === "imprint") return <ImprintPage />;
  if (info === "reporting") return <ReportingPage />;
  if (info === "about") return <AboutPage />;
  if (!Object.hasOwn(pages, info)) notFound();
  if (info === "methodology") return <MethodologyPage />;
  if (info === "learn") return <LearnPage />;
  const [title, summary] = pages[info as keyof typeof pages];
  const checkout = info === "pricing" && auth && database && billingConfig();
  const points = pointsEnabled();
  // Earning points and rewarded unlocks need a rewarded ad unit.
  const rewardedAds = Boolean(rewardedAdUnit());
  const pricing = getPricing();
  const formatPrice = (cents: number) =>
    new Intl.NumberFormat("en-IE", {
      style: "currency",
      currency: pricing.currency,
      ...(cents % 100 === 0 && { maximumFractionDigits: 0 }),
    }).format(cents / 100);
  return (
    <section className="space-y-10 py-10 md:space-y-12 md:py-16">
      <PageHeader title={title} centered={info === "pricing"}>
        {summary}
      </PageHeader>
      {info === "pricing" && (
        <div className="mx-auto grid w-full max-w-4xl gap-4">
          <PricingPlans
            free={formatPrice(0)}
            monthly={formatPrice(pricing.monthly)}
            yearly={formatPrice(pricing.yearly)}
            yearlyPerMonth={formatPrice(Math.floor(pricing.yearly / 12))}
            savingPercent={Math.max(
              0,
              Math.floor(100 - (pricing.yearly / (pricing.monthly * 12)) * 100),
            )}
            checkoutHref={checkout ? proPlansPath : null}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <section
              className={cardVariants().base({
                className: "content-start gap-4 p-6 md:p-8",
              })}
            >
              <div className="grid gap-1">
                <h2 className="text-lg font-semibold">Unlock one report</h2>
                <p className="text-sm text-muted">
                  {rewardedAds
                    ? "Watch a short ad to open the advanced report for one domain for 24 hours. Sign in to keep it in your account."
                    : points
                      ? `Spend ${defaultReportPointCost} points to open the advanced report for one scan and keep it in your account.`
                      : "Free reports show the rating, verdict and key findings. Pro opens every advanced report."}
                </p>
              </div>
              {rewardedAds ? (
                <Link
                  className={`${link} text-sm`}
                  href="/advertising-disclosure"
                >
                  How ads work
                </Link>
              ) : (
                points && (
                  <Link className={`${link} text-sm`} href="#points-title">
                    How points work
                  </Link>
                )
              )}
            </section>
            <section
              className={cardVariants().base({
                className: "content-start gap-4 p-6 md:p-8",
              })}
            >
              <div className="grid gap-1">
                <h2 className="text-lg font-semibold">
                  Building with DataDeal?
                </h2>
                <p className="text-sm text-muted">
                  {developerApiPreview
                    ? "Query ratings and findings from your own tools, paid in points."
                    : "Query ratings and findings from your own tools. The API is in preview and not open yet."}
                </p>
              </div>
              <Link className={`${link} text-sm`} href="/developers">
                Explore the API
              </Link>
            </section>
          </div>
          {points && (
            <PointsPricing earn={rewardedAds} formatPrice={formatPrice} />
          )}
        </div>
      )}
      {info !== "pricing" && (
        <div className="max-w-prose space-y-4 leading-relaxed [&>h2]:pt-4 [&>h2]:text-2xl [&>h2]:font-semibold [&>h2]:tracking-tight">
          {info === "terms" && (
            <>
              <p>
                Each report identifies its scan date and evidence.{" "}
                <Link className={textLink} href="/methodology">
                  Review the methodology
                </Link>{" "}
                to understand its scope, or{" "}
                <Link className={textLink} href="/pricing">
                  view the access and subscription terms
                </Link>
                .
                {process.env.NODE_ENV === "production" && (
                  <>
                    {" "}
                    <a
                      className={textLink}
                      href="/_next/static/licenses/third-party-notices.txt"
                    >
                      Third-party software notices
                    </a>
                  </>
                )}
              </p>
              <h2>Points</h2>
              <ul className="list-disc space-y-2 pl-6">
                <li>
                  Points pay for DataDeal features, such as opening an advanced
                  report, skipping the scan queue, rechecking a watched site or
                  a Developer API request. They have no cash value and can’t be
                  exchanged for money.
                </li>
                <li>
                  Points belong to your account and can’t be transferred, sold
                  or moved to another account.
                </li>
                <li>
                  Bought points are not refundable, except that a pack you
                  haven’t used any points from can be refunded in full through
                  the payment provider. A refund removes the pack’s points.
                </li>
                <li>
                  Paper-plane flights are a free bonus, not a purchase. Each
                  flight ends at a random point drawn evenly from 1 to{" "}
                  {flightCap}. Collect before it ends to keep the points shown;
                  if it ends first, the flight pays 0 points.
                </li>
                <li>
                  When you delete your account, its points are deleted with it
                  and can’t be restored.
                </li>
                <li>
                  Prices in points and point packs can change. We announce
                  changes on the pricing page before they apply; points you
                  already hold keep their balance.
                </li>
              </ul>
            </>
          )}
          {info === "advertising-disclosure" && (
            <>
              <h2>Where ads appear</h2>
              <p>
                Visitors without Pro can see Google AdSense ads on free reports
                and between the sections of articles. In the EEA, the UK and
                Switzerland, Google’s certified consent message (IAB TCF) asks
                first whether ads may use cookies or personal data; without
                consent Google shows only limited, non-personalized ads.{" "}
                {rewardedAds
                  ? "A rewarded ad plays only after you choose it, and the reward is shown first."
                  : "Rewarded ads for points are not live yet."}
              </p>
              <h2>What remains free</h2>
              <p>
                The score, verdict, summary, key findings, critical warnings,
                and source links are free to read, and so is every article. Pro
                members see reports and articles without ads when signed in.
              </p>
              <PrivacySettingsLink className={link}>
                Review your privacy settings
              </PrivacySettingsLink>
              <AdvertisingPrivacyHelp />
              <h2>Frequently asked questions</h2>
              <AdvertisingFaq />
            </>
          )}
        </div>
      )}
    </section>
  );
}
