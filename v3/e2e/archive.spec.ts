import { expect, test } from "@playwright/test";

// add-archive-cups-density: season archive (test data: OÖHV Landesliga Männer 2025/26 bundle).
test("last season's Landesliga: season choice → Verband → final table labelled Archiv", async ({ page }) => {
  await page.goto("/bewerbe");
  await page.locator("section[aria-labelledby=h-archiv]").getByRole("link", { name: /Saison 25\/26/ }).click();
  await expect(page).toHaveURL(/\/bewerbe\/archiv\/25-26$/);
  await page.getByRole("link", { name: /OÖHV – Oberösterreich/ }).click();
  await expect(page).toHaveURL(/\/bewerbe\/archiv\/25-26\/ooehv$/);
  await expect(page.locator("h1")).toContainText("Saison 25/26 · Archiv");
  await page.locator("#ooehv-25-26-llm-gd a").click();
  await expect(page.locator("table.standings tbody tr").first()).toBeVisible();
  await expect(page.locator(".title")).toContainText("Saison 2025/26 · Archiv");
  await expect(page.locator(".stale")).toHaveCount(0);
  await expect(page.locator(".verband a")).toHaveAttribute("href", "/bewerbe/archiv/25-26/ooehv");
});

test("a season without import answers 404", async ({ page }) => {
  expect((await page.goto("/bewerbe/archiv/16-17"))?.status()).toBe(404);
});
