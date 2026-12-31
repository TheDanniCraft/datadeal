import { expect, test } from "vitest";
import {
  isBlockPage,
  isCaptchaAddress,
  isRefusalPage,
} from "./access-interstitial";

test("recognises a self-solving challenge form and a network block page", () => {
  const reddit = `<html><head><title>Reddit</title><script>document.addEventListener("DOMContentLoaded",async function(){var e=document.forms[0];e.elements.namedItem("solution").value=n,e.requestSubmit()})</script></head><body><form method="post"><input type="hidden" name="solution"></form></body></html>`;
  expect(isBlockPage(reddit)).toBe(true);
  expect(isBlockPage("<p>You've been blocked by network security.</p>")).toBe(
    true,
  );
  expect(
    isBlockPage(`<form><input name="q"><button>Search</button></form>`),
  ).toBe(false);
});

test("tells a CAPTCHA page from an article about CAPTCHAs", () => {
  expect(
    isCaptchaAddress("https://www.example.com/px/captcha-v2/index.html?url=Lw"),
  ).toBe(true);
  expect(isCaptchaAddress("https://example.com/articles/captchas-to-try")).toBe(
    false,
  );
});

test("recognises short pages that turn a browser away", () => {
  for (const page of [
    `<title>Access Denied</title><h1>Access Denied</h1><p>You don't have permission to access this server.</p>`,
    `<title>shop.example</title><script src="https://ct.captcha-delivery.com/c.js"></script>`,
    `<title>SHOP. 403. Fehler.</title>` + "<p>Zugriff verweigert.</p>",
    `<title>Nur einen Moment…</title><p>Sicherheitsüberprüfung wird durchgeführt</p>`,
    `<p>Request unsuccessful. Incapsula incident ID: 1-2</p>`,
  ])
    expect(isRefusalPage(page)).toBe(true);
  for (const page of [
    `<title>Small site</title><p>Welcome to our shop.</p>`,
    `<title>News</title><p>Just a moment later, the train left.</p>` +
      "<p>More news of the day.</p>".repeat(300),
    `<title>Peugeot 403 club</title><p>Pictures of the car.</p>`,
    `<title>Contact</title><p>${"Write to us. ".repeat(30)}</p><script src="https://ct.captcha-delivery.com/c.js"></script>`,
  ])
    expect(isRefusalPage(page)).toBe(false);
});
