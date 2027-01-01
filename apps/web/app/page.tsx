import Link from "next/link";
import { connection } from "next/server";
import { appOrigin, brand } from "@datadeal/config";
import { DomainSearch } from "./search";
import { RecentReportList } from "./recent-report-list";
import { publishedReports } from "../lib/published-reports";
import { link } from "../lib/link-style";
import { pageMetadata } from "../lib/page-metadata";
import { articles } from "../lib/articles";
import { ArticleList } from "./articles/article-list";
import { StructuredData, publisher } from "./structured-data";
import { HomeAbout } from "./home-about";

export const metadata = pageMetadata({
  path: "/",
  title: "DataDeal: privacy reports and ratings for websites",
  description:
    "Check what a website does with your data before you sign up: cookies, trackers, outside companies and its privacy policy, in one free report.",
});

export default async function Home() {
  await connection();
  // Only rated sites: an unrated report says little on a landing page.
  const recent = (await publishedReports())
    .slice(0, 40)
    .filter(({ score }) => score !== null);
  return (
    <>
      <StructuredData
        data={[
          {
            "@type": "WebSite",
            "@id": `${appOrigin()}/#website`,
            name: brand.name,
            url: appOrigin(),
            inLanguage: "en",
            publisher: { "@id": `${appOrigin()}/#organization` },
          },
          publisher(),
        ]}
      />
      <section className="pt-12 pb-8 md:pt-16 md:pb-12">
        <p className="mb-3 text-xs font-semibold tracking-widest text-accent uppercase">
          Website privacy reports
        </p>
        <h1 className="text-[clamp(2.45rem,6vw,5.4rem)] leading-[1.08] font-bold tracking-tight">
          Know the deal <br />
          before you sign up.
        </h1>
        <p className="mt-5 mb-8 max-w-2xl text-base leading-relaxed text-muted md:text-xl">
          Enter a website to see what its privacy policy says it collects, who
          may receive it, and what DataDeal observed in a scan.
        </p>
        <DomainSearch />
      </section>
      {recent.length > 0 && (
        <section className="mb-16 grid gap-4" id="recent-reports">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div className="grid gap-1">
              <h2 className="text-2xl font-semibold">Recent reports</h2>
              <p className="text-sm text-muted">
                Sites people checked lately. Open any report for free.
              </p>
            </div>
            <Link className={`${link} text-sm`} href="/reports">
              See all reports
            </Link>
          </div>
          <RecentReportList reports={recent.slice(0, 6)} />
        </section>
      )}
      <section className="mb-16 grid gap-4" aria-labelledby="articles">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div className="grid gap-1">
            <h2 className="text-2xl font-semibold" id="articles">
              Articles to try out
            </h2>
            <p className="text-sm text-muted">
              How tracking works and what you can do about it, with something to
              click in each one.
            </p>
          </div>
          <Link className={`${link} text-sm`} href="/articles">
            See all articles
          </Link>
        </div>
        <ArticleList
          articles={articles.slice(0, 6)}
          heading="h3"
          threeColumns
        />
        <p className="text-muted">
          Found a strange name in your browser’s cookie list?{" "}
          <Link className={link} href="/cookies">
            Look it up in the cookie database
          </Link>
        </p>
      </section>
      <HomeAbout />
    </>
  );
}
