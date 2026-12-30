import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  changeSiteConfig,
  resetSiteConfig,
} from "@datadeal/config/test-support";
import { forgetRewardKeys } from "../../../../../lib/ads/reward-callback";
import {
  createRewardHolder,
  rewardedAdUnit,
  rewardHolder,
} from "../../../../../lib/local-reward";
import { GET } from "./route";

const settle = vi.hoisted(() =>
  vi.fn(async (_id: string, _receipt: string, _hash: (s: string) => string) => {
    return "settled";
  }),
);
vi.mock("../../../../../lib/reports", () => ({
  database: { settleVerifiedOffer: settle },
}));

const google = generateKeyPairSync("ec", { namedCurve: "P-256" });
const stranger = generateKeyPairSync("ec", { namedCurve: "P-256" });
const unit = "/1234/rewarded_web";
const offer = randomUUID();

function configure(enabled: boolean, callbackAdUnit: string | null = "987") {
  changeSiteConfig("production", (config) => {
    config.points.rewardedAds = { enabled, unit, callbackAdUnit };
  });
}
function call(query: string, key = google.privateKey, keyId = 7) {
  const signature = sign("sha256", Buffer.from(decodeURIComponent(query)), key);
  return GET(
    new Request(
      `https://datadeal.app/api/v1/rewards/google?${query}&signature=${signature.toString("base64url")}&key_id=${keyId}`,
    ),
  );
}
const query = (custom: string = offer, adUnit = "987") =>
  `ad_network=1&ad_unit=${adUnit}&custom_data=${custom}&transaction_id=abc`;

const keys = vi.fn(async () =>
  Response.json({
    keys: [
      {
        keyId: 7,
        pem: google.publicKey.export({ type: "spki", format: "pem" }),
      },
    ],
  }),
);
beforeEach(() => {
  forgetRewardKeys();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("BETTER_AUTH_SECRET", "s".repeat(40));
  vi.stubGlobal("fetch", keys);
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  resetSiteConfig();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  settle.mockClear();
  keys.mockClear();
});

it("offers no ads and grants nothing as committed", async () => {
  expect(rewardedAdUnit()).toBeNull();
  expect((await call(query())).status).toBe(200);
  expect(settle).not.toHaveBeenCalled();
});

it("is closed while no ad unit is set", async () => {
  changeSiteConfig("production", (config) => {
    config.points.rewardedAds.unit = null;
  });
  expect(rewardedAdUnit()).toBeNull();
  expect((await call(query())).status).toBe(404);
  expect(keys).not.toHaveBeenCalled();
});

it("checks callbacks but grants nothing before rewards are enabled", async () => {
  configure(false);
  expect((await call(query())).status).toBe(200);
  expect((await call(query(), stranger.privateKey)).status).toBe(403);
  // Enabling without the callback's ad unit id stays in the checking phase.
  configure(true, null);
  expect((await call(query())).status).toBe(200);
  expect(rewardedAdUnit()).toBeNull();
  expect(settle).not.toHaveBeenCalled();
});

it("settles a signed callback for our ad unit with the visitor's own holder", async () => {
  configure(true);
  expect(rewardedAdUnit()).toBe(unit);
  expect((await call(query())).status).toBe(200);
  const [id, receipt, hash] = settle.mock.calls[0];
  expect([id, receipt]).toEqual([offer, "abc"]);
  const scan = randomUUID();
  expect(hash(scan)).toBe(
    rewardHolder(scan, createRewardHolder(offer))!.holderHash,
  );
});

it("verifies the decoded text of a web ad unit path and reads values from it", async () => {
  configure(true, unit);
  const path = encodeURIComponent(unit);
  expect((await call(query(offer, path))).status).toBe(200);
  expect(settle).toHaveBeenCalledTimes(1);
  // Hiding a separator keeps the signature valid but can't change the values.
  const signed = query(offer, unit);
  const signature = sign("sha256", Buffer.from(signed), google.privateKey);
  const search = signed.replace("&custom_data", "%26custom_data");
  const response = await GET(
    new Request(
      `https://datadeal.app/x?${search}&signature=${signature.toString("base64url")}&key_id=7`,
    ),
  );
  expect(response.status).toBe(200);
  expect(settle.mock.calls[1].slice(0, 2)).toEqual([offer, "abc"]);
  expect(
    (
      await GET(
        new Request(
          "https://datadeal.app/x?ad_unit=%E0%A4%A&signature=AA&key_id=7",
        ),
      )
    ).status,
  ).toBe(403);
});

it("rejects foreign, altered, ambiguous and unsigned callbacks", async () => {
  configure(true);
  expect((await call(query(), stranger.privateKey)).status).toBe(403);
  expect((await call(query(), google.privateKey, 8)).status).toBe(403);
  // Signed by Google, but for another publisher's ad unit.
  expect((await call(query(offer, "555"))).status).toBe(403);
  expect((await call(query("not-an-offer"))).status).toBe(403);
  expect((await call(`${query()}&custom_data=${randomUUID()}`)).status).toBe(
    403,
  );
  const signature = sign("sha256", Buffer.from(query()), google.privateKey);
  for (const search of [
    query(),
    `${query(randomUUID())}&signature=${signature.toString("base64url")}&key_id=7`,
    `${query()}&signature=${signature.toString("base64url")}&key_id=7&x=1`,
  ])
    expect(
      (await GET(new Request("https://datadeal.app/x?" + search))).status,
    ).toBe(403);
  expect(settle).not.toHaveBeenCalled();
  // One unknown key id doesn't make every call fetch Google's keys.
  expect(keys).toHaveBeenCalledTimes(1);
});
