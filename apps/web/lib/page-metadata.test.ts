import { expect, test } from "vitest";
import { pageMetadata, reportMetadata } from "./page-metadata";

test("a rated report names its site and score and has a canonical URL", () => {
  const meta = reportMetadata("example.org", {
    scanId: "1",
    score: 62,
    grade: "Mixed",
  });
  expect(meta.title).toBe("example.org privacy report: 62/100");
  expect(meta.alternates?.canonical).toMatch(/\/report\/example\.org$/);
  expect(meta.robots).toBeUndefined();
});

test("a site without findings stays out of search", () => {
  expect(reportMetadata("example.org").robots).toEqual({
    index: false,
    follow: true,
  });
});

test("findings without a score are still worth finding", () => {
  const meta = reportMetadata("example.org", {
    scanId: "1",
    score: null,
    grade: "Unrated",
  });
  expect(meta.title).toBe("example.org privacy report");
  expect(meta.robots).toBeUndefined();
});

test("a score of zero is still a rating", () => {
  const meta = reportMetadata("example.org", {
    scanId: "1",
    score: 0,
    grade: "Poor",
  });
  expect(meta.robots).toBeUndefined();
});

test("the homepage title is not suffixed with the brand again", () => {
  expect(
    pageMetadata({ path: "/", title: "Home", description: "" }).title,
  ).toEqual({ absolute: "Home" });
});
