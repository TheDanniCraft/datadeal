import { expect, it } from "vitest";
import { cookieFigures } from "./cookie-stats";
import { cookieBySlug, cookiePath, cookies, findCookie } from "./cookies";
import { guessCookie } from "./cookies/guess";

it("gives every cookie its own address, text and source", () => {
  expect(new Set(cookies.map(({ slug }) => slug)).size).toBe(cookies.length);
  expect(new Set(cookies.map(({ summary }) => summary)).size).toBe(
    cookies.length,
  );
  for (const cookie of cookies) {
    expect(cookieBySlug(decodeURIComponent(cookiePath(cookie.slug).slice(9)))) //
      .toBe(cookie);
    expect(cookie.source.url).toMatch(/^https:\/\//);
    expect(cookie.summary.length).toBeLessThanOrEqual(80);
    expect(cookie.details.length).toBeGreaterThan(0);
  }
});

it("finds a cookie by the name a browser shows", () => {
  const slug = (name: string, site?: string | null) =>
    findCookie(name, site)?.slug;
  expect(slug("_ga")).toBe("_ga");
  expect(slug("_ga_9XK2M4")).toBe("_ga_");
  expect(slug("_pk_id.1.1fff")).toBe("_pk_id");
  expect(slug("AMCV_ABC@AdobeOrg")).toBe("AMCV_");
  expect(slug("AMCVS_ABC@AdobeOrg")).toBe("AMCVS_");
  expect(slug("nonsense")).toBeUndefined();
  // Names many companies use count only where they belong.
  expect(slug("uid")).toBe("uid");
  expect(slug("uid", "criteo.com")).toBe("uid");
  expect(slug("uid", "example.com")).toBeUndefined();
  expect(slug("uid", null)).toBeUndefined();
});

it("counts a cookie once per site", () => {
  const { total, cookies: figures } = cookieFigures([
    {
      domain: "a.example",
      cookies: [
        { name: "_ga_ONE", lifetime: "over_year", before: false },
        { name: "_ga_TWO", lifetime: "over_year", before: true },
        { name: "uid", before: true },
      ],
    },
    {
      domain: "b.example",
      cookies: [
        { name: "_ga_ONE", lifetime: "within_year", before: false },
        { name: "IDE", site: "doubleclick.net", before: false },
      ],
    },
    { domain: "c.example", cookies: [] },
  ]);
  expect(total).toBe(3);
  expect(figures.get("_ga_")).toEqual({
    sites: ["a.example", "b.example"],
    before: 1,
    own: 2,
    lifetime: "over_year",
  });
  expect(figures.get("IDE")).toEqual({
    sites: ["b.example"],
    before: 0,
    own: 0,
  });
  expect(figures.has("uid")).toBe(false);
});

it("reads what it can out of a name it doesn't know", () => {
  expect(guessCookie("__cf_clearance").similar?.slug).toBe("cf_clearance");
  expect(guessCookie("optanonconsent").similar?.slug).toBe("OptanonConsent");
  expect(guessCookie("__cf_new").hints[0]).toContain("Cloudflare");
  expect(guessCookie("my_session_id").hints[0]).toContain("visit");
  expect(guessCookie("qzx")).toEqual({ similar: undefined, hints: [] });
});
