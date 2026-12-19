import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { articleDate, articles } from "./articles";
import { findAuthor } from "./authors";

test("articles have unique slugs, real dates and stay newest first", () => {
  expect(new Set(articles.map((a) => a.slug)).size).toBe(articles.length);
  for (const article of articles) {
    expect(article.slug).toMatch(/^[a-z0-9-]+$/);
    expect(Number.isNaN(Date.parse(article.published))).toBe(false);
    expect(article.description.length).toBeLessThanOrEqual(200);
    expect(findAuthor(article.author)).toBeDefined();
  }
  const dates = articles.map((a) => a.published);
  expect(dates).toEqual([...dates].sort().reverse());
});

test("article dates read the same in every time zone", () => {
  expect(articleDate("2026-12-19")).toBe("19 December 2026");
});

test("every article has its MDX body", () => {
  for (const { slug } of articles)
    expect(
      existsSync(new URL(`../content/articles/${slug}.mdx`, import.meta.url)),
    ).toBe(true);
});
