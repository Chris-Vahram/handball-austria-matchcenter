import { expect, test } from "@playwright/test";

// add-archive-cups-density: report Heim/Gast switch and compact team rows (test data: HLA West report 93135).
const report = "/hla-challenge-west/spiel/93135";

test.describe("Spielbericht: Heim | Gast on phones", () => {
  test("one lineup at a time below 900 px, keyboard operable, shirt order kept", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(report);
    await expect(page.locator(".lineup.heim")).toBeVisible();
    await expect(page.locator(".lineup.gast")).toBeHidden();
    await page.locator("#side-heim").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#side-gast")).toBeChecked();
    await expect(page.locator(".lineup.gast")).toBeVisible();
    await expect(page.locator(".lineup.heim")).toBeHidden();
    const shirts = await page.locator(".lineup.gast tbody .nr").allTextContents();
    expect(shirts.map(Number)).toEqual([...shirts.map(Number)].sort((a, b) => a - b));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test("899 px shows the switch, 900 px both lineups without switch", async ({ page }) => {
    await page.setViewportSize({ width: 899, height: 900 });
    await page.goto(report);
    await expect(page.locator(".side-switch")).toBeVisible();
    await expect(page.locator(".lineup.gast")).toBeHidden();
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(page.locator(".side-switch")).toBeHidden();
    await expect(page.locator(".lineup.heim")).toBeVisible();
    await expect(page.locator(".lineup.gast")).toBeVisible();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  test("the switch still changes the shown lineup", async ({ page }) => {
    await page.goto(report);
    await page.locator('label[for="side-gast"]').click();
    await expect(page.locator(".lineup.gast")).toBeVisible();
    await expect(page.locator(".lineup.heim")).toBeHidden();
  });
});

test("team page: one-line results without venue", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/hla-challenge-west/team/sk-konstant-traun-edelweiss");
  const rows = page.locator(".result-row .fixture.compact");
  await expect(rows.first()).toBeVisible();
  expect(await rows.locator(".venue").count()).toBe(0);
  const heights = await rows.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...heights)).toBeLessThanOrEqual(56);
  await expect(rows.first().locator("time")).toHaveText(/^[A-Z][a-z] \d{2}\.\d{2}\.$/);
});
