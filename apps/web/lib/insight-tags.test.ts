import { describe, expect, it } from "vitest";
import { insightsHref, parseGroups, tagLabel } from "./insight-tags";

describe("insight groups in the URL", () => {
  const clean = (tags: string[]) => tags.filter((tag) => tag.includes(":"));

  it("round-trips groups", () => {
    const href = insightsHref(["country:de", "provider:x.com"], []);
    expect(href).toBe("/insights?g=country%3Ade%2Cprovider%3Ax.com&g=");
    const query = new URLSearchParams(href.split("?")[1]);
    expect(parseGroups(query.getAll("g"), clean)).toEqual([
      ["country:de", "provider:x.com"],
      [],
    ]);
  });

  it("treats no groups as all sites, and keeps at most three", () => {
    expect(insightsHref([])).toBe("/insights");
    expect(parseGroups(undefined, clean)).toEqual([[]]);
    expect(parseGroups(["a:1", "b:2", "c:3", "d:4"], clean)).toHaveLength(3);
  });
});

describe("tag labels", () => {
  it("names companies, purposes and site types", () => {
    expect(tagLabel("company:google")).toBe("Google");
    expect(tagLabel("company:vg-wort")).toBe("VG Wort");
    expect(tagLabel("purpose:advertising")).toBe("Advertising");
    expect(tagLabel("category:news")).toBe("News and magazines");
  });
});
