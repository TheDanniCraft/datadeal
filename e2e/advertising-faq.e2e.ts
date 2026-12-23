import { expect, test } from "@playwright/test";

for (const mode of ["keyboard", "touch", "scripts blocked"] as const) {
  test(`advertising questions and browser guidance open and close with ${mode}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      hasTouch: mode === "touch",
      javaScriptEnabled: mode !== "scripts blocked",
      viewport: { width: mode === "touch" ? 390 : 1280, height: 844 },
    });
    try {
      const page = await context.newPage();
      await page.goto("/advertising-disclosure");
      const question = "Why does DataDeal use advertising?";
      const trigger =
        mode === "scripts blocked"
          ? page.getByText(question, { exact: true })
          : page.getByRole("button", { name: question, exact: true });
      const answer = page.getByText(/^Website scans, storage/);
      const toggle = () =>
        mode === "touch" ? trigger.tap() : trigger.press("Enter");
      await expect(answer).toBeHidden();
      await toggle();
      await expect(answer).toBeVisible();
      await toggle();
      await expect(answer).toBeHidden();
      for (const [label, content] of [
        ["Firefox", "Tell websites not to sell or share my data"],
        ["Chrome", "look under Site requests for the opt-out request"],
        ["Microsoft Edge", "Tracking prevention"],
        ["Safari on Mac", "Prevent cross-site tracking"],
      ]) {
        if (mode === "scripts blocked") {
          const heading = page.getByText(label, { exact: true });
          await heading.press("Enter");
          await expect(heading.locator("..").locator("p")).toContainText(
            content,
          );
          continue;
        }
        const tab = page.getByRole("tab", { name: label, exact: true });
        if (mode === "touch") await tab.tap();
        else if (label === "Firefox") await tab.focus();
        else await page.keyboard.press("ArrowRight");
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(
          page.getByRole("tabpanel", { name: label, exact: true }),
        ).toContainText(content);
      }
    } finally {
      await context.close();
    }
  });
}
