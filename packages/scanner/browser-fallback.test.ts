import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { beforeEach, expect, it, vi } from "vitest";
import { scan, withBrowserFallback, type BrowserPageReader } from "./index";

const { request, lookup } = vi.hoisted(() => ({
  request: vi.fn(),
  lookup: vi.fn(),
}));

vi.mock("node:https", () => ({ request }));
vi.mock("node:dns/promises", () => ({
  lookup,
  Resolver: class {
    async resolveCname() {
      return [];
    }
  },
}));

const scanId = "11000000-0000-4000-8000-000000000002";

// Every plain request is refused with 403 except the www redirect.
function refusePlainClient() {
  request.mockImplementation((url: URL, _options, callback) =>
    Object.assign(new EventEmitter(), {
      end: () =>
        callback(
          Object.assign(Readable.from([Buffer.from("")]), {
            statusCode: url.href === "https://example.com/" ? 301 : 403,
            headers:
              url.href === "https://example.com/"
                ? { location: "https://www.example.com/" }
                : {},
          }),
        ),
    }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  lookup.mockResolvedValue([{ address: "93.184.215.14", family: 4 }]);
});

it("fails as blocked without a browser to fall back on", async () => {
  refusePlainClient();
  await expect(scan(scanId, "example.com")).rejects.toThrow(
    "Site returned an access challenge",
  );
});

it("reads a refused homepage and its policy in the browser", async () => {
  refusePlainClient();
  const read = vi.fn<BrowserPageReader>(async (url) => ({
    url: url.href,
    html:
      url.pathname === "/"
        ? '<title>Example</title><a href="/privacy">Privacy policy</a>'
        : "<h1>Privacy policy</h1><p>We process inquiries submitted through the contact form.</p>",
    headers: { server: "example" },
    setCookies: ["session=1; Path=/; Secure; HttpOnly"],
  }));
  const report = await withBrowserFallback(read, () =>
    scan(scanId, "example.com"),
  );
  expect(read.mock.calls[0][0].href).toBe("https://www.example.com/");
  expect(report.evidence[0]).toMatchObject({
    id: "homepage-http-cookies",
    url: "https://www.example.com/",
  });
  expect(report.evidence.map(({ url }) => url)).toContain(
    "https://www.example.com/privacy",
  );
});

it("still fails as blocked when the browser sees a challenge too", async () => {
  refusePlainClient();
  const read = vi.fn<BrowserPageReader>(async (url) => ({
    url: url.href,
    html: "<title>Just a moment...</title>",
    headers: { "cf-mitigated": "challenge" },
    setCookies: [],
  }));
  await expect(
    withBrowserFallback(read, () => scan(scanId, "example.com")),
  ).rejects.toThrow("Site returned an access challenge");
});

it("does not follow the browser off the site", async () => {
  refusePlainClient();
  const read = vi.fn<BrowserPageReader>(async () => ({
    url: "https://elsewhere.example.net/",
    html: "<title>Elsewhere</title>",
    headers: {},
    setCookies: [],
  }));
  await expect(
    withBrowserFallback(read, () => scan(scanId, "example.com")),
  ).rejects.toThrow("Redirect outside scan scope");
});
