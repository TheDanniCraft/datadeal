import { connection } from "next/server";
import { PageHeader } from "../page-header";
import { cookies } from "../../lib/cookies";
import { currentCookieFigures } from "../../lib/cookie-figures";
import { textLink } from "../../lib/link-style";
import { pageMetadata } from "../../lib/page-metadata";
import { StructuredData, breadcrumbs } from "../structured-data";
import { CookieList } from "./cookie-list";

export const metadata = pageMetadata({
  path: "/cookies",
  title: "Cookie database: what each cookie does",
  description:
    "Look up a cookie by its name, such as _ga, _fbp or __cf_bm: who it belongs to, what it is for, and on how many websites we found it.",
});

/** Every cookie we can explain, the most common first. */
export default async function CookiesPage() {
  await connection();
  const figures = await currentCookieFigures();
  const rows = cookies
    .map(({ slug, name, owner, purpose, summary }) => ({
      slug,
      name,
      owner,
      purpose,
      summary,
      sites: figures?.cookies.get(slug)?.sites.length ?? 0,
    }))
    .sort((a, b) => b.sites - a.sites || a.name.localeCompare(b.name));
  return (
    <section className="grid gap-10 py-10 md:gap-12 md:py-16">
      <StructuredData data={breadcrumbs(["Cookie database", "/cookies"])} />
      <PageHeader title="Cookie database">
        <p className="max-w-prose text-lg leading-relaxed text-muted">
          Found a strange name in your browser’s cookie list? Look it up. Each
          entry says who the cookie belongs to and what it is for
          {figures && figures.total > 0
            ? `, and how often we met it on the ${figures.total} websites we scanned`
            : ""}
          . New to this? Start with{" "}
          <a className={textLink} href="/articles/cookie-names-explained">
            how to read a cookie’s name
          </a>
          .
        </p>
      </PageHeader>
      <CookieList rows={rows} counted={Boolean(figures?.total)} />
    </section>
  );
}
