import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { articles } from "./articles";
import { shareExcerpt } from "./share-image";

test("an excerpt keeps whole sentences within the limit", () => {
  expect(shareExcerpt(["One two.", "Three four.", "Five."], 20)).toBe(
    "One two. Three four.",
  );
});

test("a single long sentence is cut at a word", () => {
  expect(shareExcerpt(["Alpha beta, gamma delta"], 14)).toBe("Alpha beta…");
  expect(shareExcerpt([], 14)).toBe("");
});

test("the Docker build receives the fonts the cards are drawn with", () => {
  const allowed = readFileSync(
    new URL("../../../.dockerignore", import.meta.url),
    "utf8",
  );
  for (const name of ["Regular", "Bold"])
    expect(allowed).toContain(`!apps/web/app/fonts/Inter-${name}.ttf`);
});

// scripts/build-article-art.mts makes them.
test.each(articles)("$slug has a picture for its link preview", ({ slug }) => {
  expect(
    existsSync(new URL(`../public/article-art/${slug}.png`, import.meta.url)),
  ).toBe(true);
});
