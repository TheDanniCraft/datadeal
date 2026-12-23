import { expect, type Page } from "@playwright/test";

export async function viewEvidenceInReport(page: Page) {
  // The network graph's card is a dialog too and may still be closing.
  const dialog = page.getByRole("dialog").filter({
    has: page.getByRole("link", { name: "View evidence in report" }),
  });
  // Policy text is quoted; browser visits show their numbers instead.
  await expect(dialog.locator("mark, dl").first()).toBeVisible();
  await expect(dialog.locator("time")).toHaveAttribute("datetime", /T/);
  await dialog.getByRole("link", { name: "View evidence in report" }).click();
  await expect(dialog).toBeHidden();
}
