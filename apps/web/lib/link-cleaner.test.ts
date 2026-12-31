import { expect, it } from "vitest";
import { cleanLink } from "./link-cleaner";

it("drops who shared a link and keeps what the page needs", () => {
  expect(
    cleanLink("https://www.instagram.com/reel/abc/?igsh=x1", true)?.clean,
  ).toBe("https://www.instagram.com/reel/abc/");
  expect(
    cleanLink("https://www.youtube.com/watch?v=abc&is=x1&t=42", true)?.clean,
  ).toBe("https://www.youtube.com/watch?v=abc&t=42");
  // The same name elsewhere may be something the page needs.
  expect(cleanLink("https://shop.example/?si=4", true)?.clean).toBe(
    "https://shop.example/?si=4",
  );
});

it("drops ad clicks and campaigns", () => {
  const link = cleanLink(
    "shop.example/boots?size=42&utm_source=mail&fbclid=a&gclid=b",
    true,
  );
  expect(link?.clean).toBe("https://shop.example/boots?size=42");
  expect(link?.parts.map(({ kind }) => kind)).toEqual([
    "needed",
    "campaign",
    "click",
    "click",
  ]);
});

it("keeps a partner's commission only when asked to", () => {
  const link = "https://www.amazon.de/dp/B0?tag=friend-21&gclid=b";
  expect(cleanLink(link, true)?.clean).toBe(
    "https://www.amazon.de/dp/B0?tag=friend-21",
  );
  expect(cleanLink(link, false)?.clean).toBe("https://www.amazon.de/dp/B0");
  expect(cleanLink("https://amazon.evil.example/?tag=a", false)?.clean).toBe(
    "https://amazon.evil.example/?tag=a",
  );
});

it("says when the code is the link itself, and when it is no link", () => {
  expect(cleanLink("https://vm.tiktok.com/ZM123/", true)?.short).toBe(true);
  expect(cleanLink("https://www.tiktok.com/@a/video/1", true)?.short).toBe(
    false,
  );
  expect(cleanLink("hello there", true)).toBeUndefined();
  expect(cleanLink("", true)).toBeUndefined();
});
