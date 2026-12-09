import { expect, test } from "vitest";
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
