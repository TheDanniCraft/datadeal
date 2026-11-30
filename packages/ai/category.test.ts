import { describe, expect, it } from "vitest";
import type { ScanReport } from "@datadeal/contracts";
import { categoryInput, parseCategory } from "./category";

describe("site category", () => {
  it("accepts a known category and normalises medium confidence", () => {
    expect(parseCategory({ category: "shop", confidence: "medium" })).toEqual({
      category: "shop",
      confidence: "moderate",
    });
  });

  it("rejects categories outside the list", () => {
    expect(parseCategory({ category: "casino", confidence: "high" })).toBe(
      null,
    );
    expect(parseCategory("shop")).toBe(null);
  });

  it("gives the AI what the site says about itself", () => {
    const report = {
      domain: "otto.de",
      siteIdentity: { title: "OTTO – Mode, Möbel & Technik", name: "OTTO" },
      policyBrief: [
        { topic: "collection", text: "OTTO stores orders.", source: "p1" },
      ],
      pageSample: {
        discovered: 3,
        discoveryLimited: false,
        limit: 3,
        pages: [
          { url: "https://www.otto.de/", source: "sitemap" },
          { url: "https://www.otto.de/damen/mode/", source: "sitemap" },
        ],
      },
      evidence: [
        {
          id: "imprint",
          kind: "declared_first_party",
          url: "https://www.otto.de/service/impressum/",
          excerpt: "Otto GmbH & Co. KGaA, Hamburg",
        },
        {
          id: "policy",
          kind: "declared_first_party",
          url: "https://www.otto.de/service/datenschutz/",
          excerpt: "Privacy text",
        },
      ],
    } as unknown as ScanReport;
    expect(categoryInput(report)).toEqual({
      domain: "otto.de",
      title: "OTTO – Mode, Möbel & Technik",
      name: "OTTO",
      policySummary: ["OTTO stores orders."],
      imprint: "Otto GmbH & Co. KGaA, Hamburg",
      samplePages: ["/damen/mode/"],
    });
  });
});
