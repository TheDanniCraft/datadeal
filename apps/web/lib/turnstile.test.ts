import { afterEach, expect, it, vi } from "vitest";
import { siteProfiles } from "@datadeal/config";
import { passedTurnstile, turnstileSecret } from "./turnstile";

vi.mock("@datadeal/config", async (original) => ({
  ...(await original<typeof import("@datadeal/config")>()),
  appOrigin: () => "https://datadeal.app",
}));

const site = siteProfiles.production;
const env = { TURNSTILE_SECRET_KEY: "secret" };
const answer = (body: object) => {
  const fetch = vi.fn(async (_url: string, _request: RequestInit) =>
    Response.json(body),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

it("accepts a check that was passed on our page, for this form", async () => {
  const fetch = answer({
    success: true,
    action: "newsletter",
    hostname: "datadeal.app",
  });
  expect(await passedTurnstile("token", "203.0.113.7", env, site)).toBe(true);
  expect(JSON.parse(String(fetch.mock.calls[0][1].body))).toEqual({
    secret: "secret",
    response: "token",
    remoteip: "203.0.113.7",
  });
});

it.each([
  { success: false },
  { success: true, action: "login", hostname: "datadeal.app" },
  { success: true, action: "newsletter", hostname: "elsewhere.example" },
])("refuses %o", async (body) => {
  answer(body);
  expect(await passedTurnstile("token", null, env, site)).toBe(false);
});

it("refuses everybody without a secret or an answer", async () => {
  const fetch = vi.fn(async () => {
    throw new Error("offline");
  });
  vi.stubGlobal("fetch", fetch);
  expect(turnstileSecret({}, site)).toBeNull();
  expect(await passedTurnstile("token", null, {}, site)).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
  expect(await passedTurnstile("token", null, env, site)).toBe(false);
});
