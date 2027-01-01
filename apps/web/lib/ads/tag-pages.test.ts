import { expect, it } from "vitest";
import { loadsAdsenseTag } from "./tag-pages";

it("keeps the AdSense tag off reports unless the config allows it", () => {
  expect(loadsAdsenseTag("/report/example.com", false)).toBe(false);
  expect(loadsAdsenseTag("/report/example.com", true)).toBe(true);
  for (const path of ["/", "/reports", "/articles/what-is-doubleclick"])
    expect(loadsAdsenseTag(path, false)).toBe(true);
});
