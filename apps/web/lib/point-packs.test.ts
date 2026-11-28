import { afterEach, expect, it, vi } from "vitest";
import {
  describePointPacks,
  parsePointPacks,
  pointPackConfig,
  purchasablePointPacks,
} from "./point-packs";
import { pointsEnabled } from "./local-reward";
import {
  resetSiteConfig,
  setCreemProducts,
} from "@datadeal/config/test-support";
vi.mock("./local-reward", () => ({ pointsEnabled: vi.fn() }));

afterEach(() => {
  resetSiteConfig();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

function sandbox(packs: string) {
  vi.stubEnv("CREEM_API_KEY", "test-key");
  vi.stubEnv("CREEM_WEBHOOK_SECRET", "secret");
  setCreemProducts({ monthly: "prod_month", yearly: "prod_year", packs });
}

it("parses packs sorted by points and tolerates spacing", () => {
  expect(
    parsePointPacks(" 50000:2000:prod_l , 10000:500:prod_s,25000:1100:prod_m "),
  ).toEqual([
    { points: 10000, price: 500, product: "prod_s" },
    { points: 25000, price: 1100, product: "prod_m" },
    { points: 50000, price: 2000, product: "prod_l" },
  ]);
});

it.each([
  undefined,
  "",
  "10000:500",
  "10000:500:prod:extra",
  "0:500:prod",
  "10000:99:prod",
  "-5:500:prod",
  "1.5:500:prod",
  "10000:500:bad product",
  "10000:500:prod_a,25000:1100:prod_a",
  "10000:500:prod_a,10000:600:prod_b",
  "10000:500:prod_a,",
])("withholds every pack for %j", (value) => {
  expect(parsePointPacks(value)).toBeNull();
});

it("sells the configured packs and withholds all of them when one lacks a product", () => {
  sandbox("25000:1100:prod_m,10000:500:prod_s");
  expect(pointPackConfig()?.packs).toEqual([
    { points: 10000, price: 500, product: "prod_s" },
    { points: 25000, price: 1100, product: "prod_m" },
  ]);
  // Production sells the three live packs.
  vi.stubEnv("NODE_ENV", "production");
  resetSiteConfig();
  expect(pointPackConfig()?.packs.map((pack) => pack.points)).toEqual([
    10000, 25000, 50000,
  ]);
  vi.unstubAllEnvs();
  sandbox("25000:1100");
  expect(pointPackConfig()).toBeNull();
  // Without the Creem API key nothing is sold.
  sandbox("10000:500:prod_s");
  vi.stubEnv("CREEM_API_KEY", "");
  expect(pointPackConfig()).toBeNull();
});

it("sells packs in either Creem mode while points are on, never a Pro product", () => {
  sandbox("10000:500:prod_s");
  vi.mocked(pointsEnabled).mockReturnValue(true);
  expect(purchasablePointPacks()?.packs).toHaveLength(1);
  vi.mocked(pointsEnabled).mockReturnValue(false);
  expect(purchasablePointPacks()).toBeNull();
  vi.mocked(pointsEnabled).mockReturnValue(true);
  // The production profile sells packs in live mode once products exist.
  vi.stubEnv("NODE_ENV", "production");
  expect(purchasablePointPacks()).toMatchObject({
    mode: "live",
    api: "https://api.creem.io",
    packs: [{ points: 10000, price: 500, product: "prod_s" }],
  });
  vi.stubEnv("NODE_ENV", "test");
  sandbox("10000:500:prod_s,25000:1100:prod_year");
  expect(purchasablePointPacks()).toBeNull();
});

it("prices each pack per 1,000 points and its saving against the smallest", () => {
  expect(
    describePointPacks([
      { points: 50000, price: 2000, product: "l" },
      { points: 10000, price: 500, product: "s" },
      { points: 25000, price: 1100, product: "m" },
    ]).map(({ product, perThousand, save }) => [product, perThousand, save]),
  ).toEqual([
    ["s", 50, 0],
    ["m", 44, 12],
    ["l", 40, 20],
  ]);
});
