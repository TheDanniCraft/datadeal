import { load } from "cheerio";
import { expect, it } from "vitest";
import { siteIdentity } from "./index";

it("reads the homepage title, description and site name", () => {
  const $ = load(`<html><head>
    <title>  OTTO –
      Mode, Möbel &amp; Technik </title>
    <meta name="Description" content="Online-Shop für Mode und Möbel.">
    <meta property="og:site_name" content="OTTO">
  </head><body><svg><title>Icon</title></svg></body></html>`);
  expect(siteIdentity($)).toEqual({
    title: "OTTO – Mode, Möbel & Technik",
    description: "Online-Shop für Mode und Möbel.",
    name: "OTTO",
  });
});

it("cuts long text at a word and skips pages that say nothing", () => {
  const long = "word ".repeat(200);
  const identity = siteIdentity(load(`<title>${long}</title>`));
  expect(identity!.title.length).toBeLessThanOrEqual(200);
  expect(identity!.title.endsWith("word…")).toBe(true);
  expect(siteIdentity(load("<p>Hello</p>"))).toBeUndefined();
});
