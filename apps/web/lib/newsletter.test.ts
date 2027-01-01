import { afterEach, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { siteProfiles } from "@datadeal/config";
import { articles } from "./articles";
import {
  announceNewArticles,
  announcement,
  newsletterOpen,
  subscribe,
} from "./newsletter";

const site = {
  ...siteProfiles.production,
  newsletter: { contactBookId: "book", turnstileSiteKey: "site" },
};
const env = { USESEND_API_KEY: "test", TURNSTILE_SECRET_KEY: "test" };
const published = [
  {
    slug: "one",
    title: "First & best",
    description: "About one.",
    topic: "Guide",
    minutes: 4,
  },
  {
    slug: "two",
    title: "Second",
    description: "About two.",
    topic: "Explainer",
    minutes: 5,
  },
];
const store = (claimed: string[]) => ({
  claimUnannouncedArticles: vi.fn(async () => claimed),
  releaseArticles: vi.fn(async () => {}),
});
const answer = (status: number) => {
  const fetch = vi.fn(
    async (_url: URL, _request: RequestInit) => new Response("{}", { status }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

it("is off without a contact book or a key", async () => {
  expect(newsletterOpen(env, { ...site, newsletter: null })).toBe(false);
  expect(newsletterOpen({}, site)).toBe(false);
  expect(newsletterOpen({ USESEND_API_KEY: "test" }, site)).toBe(false);
  expect(newsletterOpen(env, site)).toBe(true);
  const articles = store(["one"]);
  expect(await announceNewArticles(articles, {}, site, published)).toBe(0);
  expect(articles.claimUnannouncedArticles).not.toHaveBeenCalled();
});

it("adds an address to the contact book", async () => {
  const fetch = answer(200);
  await subscribe("reader@example.test", env, site);
  const [url, request] = fetch.mock.calls[0];
  expect(url.pathname).toBe("/api/v1/contactBooks/book/contacts");
  expect(JSON.parse(String(request.body))).toEqual({
    email: "reader@example.test",
  });
});

it("announces only new articles, with a way to unsubscribe", async () => {
  const fetch = answer(200);
  expect(await announceNewArticles(store(["one"]), env, site, published)).toBe(
    1,
  );
  const [url, request] = fetch.mock.calls[0];
  const mail = JSON.parse(String(request.body));
  expect(url.pathname).toBe("/api/v1/campaigns");
  expect(mail).toMatchObject({
    subject: "First & best",
    contactBookId: "book",
    sendNow: true,
  });
  expect(mail.html).toContain("/articles/one");
  expect(mail.html).toContain("First &amp; best");
  expect(mail.html).toContain("{{usesend_unsubscribe_url}}");
});

it("sends nothing when everything was announced", async () => {
  const fetch = answer(200);
  expect(await announceNewArticles(store([]), env, site, published)).toBe(0);
  expect(fetch).not.toHaveBeenCalled();
});

it("puts several articles into one mail", () => {
  const mail = announcement(published, "https://datadeal.app");
  expect(mail.subject).toBe("First & best, and 1 more");
  for (const { slug } of published) {
    expect(mail.html).toContain(
      `href="https://datadeal.app/articles/${slug}?utm_source=newsletter"`,
    );
    expect(mail.html).toContain(
      `src="https://datadeal.app/article-art/${slug}.png"`,
    );
  }
});

it("has a picture for every article", () => {
  for (const { slug } of articles)
    expect(
      existsSync(new URL(`../public/article-art/${slug}.png`, import.meta.url)),
      slug,
    ).toBe(true);
});

it("gives articles back when the mail was refused", async () => {
  answer(400);
  const articles = store(["one"]);
  await expect(
    announceNewArticles(articles, env, site, published),
  ).rejects.toThrow("400");
  expect(articles.releaseArticles).toHaveBeenCalledWith(["one"]);
});

it("keeps them when no answer came, so no mail goes out twice", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("timeout");
    }),
  );
  const articles = store(["one"]);
  await expect(
    announceNewArticles(articles, env, site, published),
  ).rejects.toThrow("timeout");
  expect(articles.releaseArticles).not.toHaveBeenCalled();
});
