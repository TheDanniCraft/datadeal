import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { GET } from "../app/api/local-origin/route";
import { proxy } from "../proxy";

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["localhost:3100", "POST", "text/html"],
  ["localhost:3100", "GET", "application/json"],
  ["localhost:3101", "GET", "text/html"],
  ["unrelated.example:3100", "GET", "text/html"],
  ["127.0.0.1:3100", "GET", "text/html"],
])("leaves %s %s %s alone", (host, method, accept) => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3100");
  expect(
    proxy(
      new NextRequest("http://" + host + "/account", {
        method,
        headers: { host, accept },
      }),
    ),
  ).toBeUndefined();
});

it("keeps the path and query when it redirects to the configured origin", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3100");
  const headers = { host: "localhost:3100", accept: "text/html" };
  const url = "http://localhost:3100/account?returnTo=/account/developer";
  const rewrite = proxy(new NextRequest(url, { headers }))!;
  expect(new URL(rewrite.headers.get("x-middleware-rewrite")!).pathname).toBe(
    "/api/local-origin",
  );
  const response = GET(
    new Request(url, {
      headers: {
        "x-local-path": rewrite.headers.get(
          "x-middleware-request-x-local-path",
        )!,
        "x-local-query": rewrite.headers.get(
          "x-middleware-request-x-local-query",
        )!,
      },
    }),
  );
  expect(response.headers.get("location")).toBe(
    "http://127.0.0.1:3100/account?returnTo=/account/developer",
  );
});

it("disables both halves of the local redirect in production", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3100");
  const req = new NextRequest("http://localhost:3100/account", {
    headers: { host: "localhost:3100", accept: "text/html" },
  });
  expect(proxy(req)).toBeUndefined();
  expect(GET(req).status).toBe(404);
});
