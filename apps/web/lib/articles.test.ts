import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { articleChanged, articleDate, articles } from "./articles";
import { findAuthor } from "./authors";

test("articles have unique slugs, real dates and stay newest first", () => {
  expect(new Set(articles.map((a) => a.slug)).size).toBe(articles.length);
  for (const article of articles) {
    expect(article.slug).toMatch(/^[a-z0-9-]+$/);
    expect(Number.isNaN(Date.parse(article.published))).toBe(false);
    expect(articleChanged(article) >= article.published).toBe(true);
    expect(article.description.length).toBeLessThanOrEqual(200);
    expect(findAuthor(article.author)).toBeDefined();
  }
  const dates = articles.map((a) => a.published);
  expect(dates).toEqual([...dates].sort().reverse());
});

test("article dates read the same in every time zone", () => {
  expect(articleDate("2026-12-19")).toBe("19 December 2026");
});

test("guessing questions come before their answer", () => {
  for (const { slug, description } of articles) {
    const body = readFileSync(
      new URL(`../content/articles/${slug}.mdx`, import.meta.url),
      "utf8",
    );
    for (const guess of body.matchAll(/<Guess[^>]*?answer=\{(\d+)\}/g)) {
      // Links and code hold numbers that tell nobody the answer.
      const before = (description + body.slice(0, guess.index))
        .replace(/\]\([^)]*\)/g, "]")
        .replace(/```[^]*?```/g, "");
      expect(before, slug).not.toMatch(
        new RegExp(`(?<![\\d,.])${guess[1]}(?![\\d,.]\\d|\\d)`),
      );
    }
  }
});

test("every article has its MDX body and an honest reading time", () => {
  for (const { slug, minutes } of articles) {
    const body = readFileSync(
      new URL(`../content/articles/${slug}.mdx`, import.meta.url),
      "utf8",
    );
    // About 220 words a minute; a small edit needn't change the figure.
    expect(
      Math.abs(body.split(/\s+/).length / 220 - minutes),
      slug,
    ).toBeLessThan(1);
  }
});
