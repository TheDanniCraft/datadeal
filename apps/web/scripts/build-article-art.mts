/**
 * Saves every article's illustration as a picture for link previews, which
 * can't draw the page's own SVG. Run it after adding or changing one, with the
 * development server running:
 *
 *   bun apps/web/scripts/build-article-art.mts http://localhost:3000
 */
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { articles } from "../lib/articles";

const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: "dark",
  reducedMotion: "reduce",
});
for (const { slug } of articles) {
  await page.goto(`${origin}/articles/${slug}`);
  const art = page.locator("article > header [aria-hidden=true]").first();
  // The preview draws its own corners.
  await art.evaluate((element) => {
    element.style.borderRadius = "0";
  });
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "mouve-dark",
  );
  await art.screenshot({
    path: fileURLToPath(
      new URL(`../public/article-art/${slug}.png`, import.meta.url),
    ),
  });
}
await browser.close();
console.log(`${articles.length} pictures saved`);
