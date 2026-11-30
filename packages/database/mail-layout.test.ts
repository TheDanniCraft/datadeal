import { expect, it } from "vitest";
import { mailHtml, mailText } from "./mail-layout";

const content = {
  preview: "Preview <b>",
  heading: "Sign in to DataDeal",
  paragraphs: ['Use "this" & that.'],
  details: ["Score: 41 → 36"],
  action: { label: "Sign in", href: "https://datadeal.app/x?a=1&b=2" },
  footer: "Why you got this.",
  footerLink: { label: "Settings", href: "https://datadeal.app/account" },
};

it("escapes every value and links the button and its fallback", () => {
  const html = mailHtml(content);
  expect(html).toContain("Preview &lt;b&gt;");
  expect(html).toContain("Use &quot;this&quot; &amp; that.");
  expect(
    html.match(/href="https:\/\/datadeal\.app\/x\?a=1&amp;b=2"/g),
  ).toHaveLength(2);
  expect(html).not.toContain("<b>");
});

it("writes the same mail as plain text", () => {
  expect(mailText(content)).toBe(
    [
      "Sign in to DataDeal",
      "",
      'Use "this" & that.',
      "",
      "Score: 41 → 36",
      "",
      "Sign in: https://datadeal.app/x?a=1&b=2",
      "",
      "—",
      "Why you got this. Settings: https://datadeal.app/account",
    ].join("\n"),
  );
});
