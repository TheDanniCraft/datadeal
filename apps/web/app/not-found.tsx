import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@heroui/styles";
import { articles } from "../lib/articles";
import { ArticleList } from "./articles/article-list";
import { ColorScheme } from "./color-scheme";
import { CookieZero } from "./cookie-zero";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  // Another article for every wrong address.
  const article = articles[Math.floor(Math.random() * articles.length)];
  return (
    <>
      {/* The 404 can render in the browser without the layout's effects. */}
      <ColorScheme />
      <div className="mx-auto grid max-w-2xl justify-items-center gap-8 py-16 text-center md:py-24">
        <CookieZero />
        <div className="grid gap-4">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance md:text-5xl">
            This page left no trace
          </h1>
          <p className="text-lg leading-relaxed text-muted">
            We looked everywhere. Either the address has a typo, or the page has
            moved.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link className={buttonVariants({ variant: "primary" })} href="/">
            Check a website
          </Link>
          <Link
            className={buttonVariants({ variant: "secondary" })}
            href="/reports"
          >
            See all reports
          </Link>
        </div>
      </div>
      <section
        aria-labelledby="read-instead"
        className="mx-auto grid max-w-4xl gap-6 border-t border-border py-10 md:py-12"
      >
        <h2 id="read-instead" className="text-2xl font-semibold tracking-tight">
          While you’re here
        </h2>
        <ArticleList articles={[article]} heading="h3" featured />
      </section>
    </>
  );
}
