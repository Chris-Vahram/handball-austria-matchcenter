import { expect, test, type Page } from "@playwright/test";

// improve-v3-orientation: header link, top leagues on first visit, sub-pages without tabs, one centred column.
const TEAM = "/hla-challenge-west/team/sk-konstant-traun-edelweiss";
const REPORT = "/hla-challenge-west/spiel/93135";

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

test.describe("header link Bewerbe", () => {
  for (const width of [320, 390]) {
    test(`from a Spielbericht and the first-visit home at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      for (const path of [REPORT, "/"]) {
        await page.goto(path);
        const link = page.locator(".bar").getByRole("link", { name: "Bewerbe", exact: true });
        const [l, brand] = [(await link.boundingBox())!, await box(page, ".brand")];
        expect(l.height).toBeGreaterThanOrEqual(44);
        expect(l.width).toBeGreaterThanOrEqual(44);
        expect(Math.abs(l.y + l.height / 2 - (brand.y + brand.height / 2))).toBeLessThan(12); // still one row
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await link.click();
        await expect(page).toHaveURL(/\/bewerbe$/);
        await expect(page.locator("h1")).toHaveText("Bewerbe");
      }
    });
  }
});

test.describe("top leagues on first visit", () => {
  test("only leagues that exist, landing on their heading", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    await page.goto("/");
    const links = page.getByRole("navigation", { name: "Top-Ligen" }).getByRole("link");
    // The frozen test data has two of the six top leagues; the others must not be linked.
    await expect(links).toHaveText(["HLA Challenge", "ÖHB Cup Männer"]);
    for (const [name, key] of [["HLA Challenge", "hla-challenge"], ["ÖHB Cup Männer", "cup-maenner"]]) {
      await page.goto("/");
      await links.filter({ hasText: name }).click();
      await expect(page).toHaveURL(new RegExp(`/bewerbe/oehb#${key}$`));
      await expect(page.locator(`h2#${key}`)).toContainText(name);
      await expect(page.locator(`h2#${key}`)).toBeInViewport({ ratio: 1 });
    }
  });

  test("absent with favorites", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("matchcenter:my-competitions", JSON.stringify(["landesliga-ooe"])));
    await page.reload();
    await expect(page.locator("h1")).toHaveText("Meine Favoriten");
    await expect(page.getByRole("navigation", { name: "Top-Ligen" })).toHaveCount(0);
  });
});

test.describe("top leagues without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("are part of the server-rendered first visit", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Top-Ligen" }).getByRole("link")).toHaveCount(2);
  });
});

test("sub-pages: one back link to the Bewerb, no tabs, also in the archive", async ({ page }) => {
  await page.goto("/ooehv-25-26-llm-gd");
  const archivedTeam = (await page.locator("table.standings a").first().getAttribute("href"))!;
  const league = "HLA Challenge West · Hauptrunde";
  for (const [path, label, name, home] of [
    [TEAM, "Team", league, "/hla-challenge-west"],
    [REPORT, "Spielbericht", league, "/hla-challenge-west"],
    ["/hla-challenge-west/vorschau/25", "Vorschau", league, "/hla-challenge-west"],
    ["/hla-challenge-west/torschuetzen", "Alle Ranglisten", league, "/hla-challenge-west"],
    [archivedTeam, "Team", null, "/ooehv-25-26-llm-gd"]
  ]) {
    await page.goto(path!);
    await expect(page.locator(".tabs")).toHaveCount(0);
    await expect(page.locator(".crumb [aria-current=page]")).toHaveText(label!);
    const back = page.locator(".crumb").getByRole("link");
    if (name) await expect(back).toHaveText(name);
    await back.click();
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await expect(page.locator(".tabs")).toBeVisible();
  }
});

test("1280 px: same centred column on every page, aligned with the logo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const paths = ["/", "/bewerbe", "/bewerbe/oehb", "/hla-challenge-west", "/hla-challenge-west/spielplan", "/hla-challenge-west/statistik",
    "/hla-challenge-west/torschuetzen", TEAM, REPORT, "/suche?q=traun", "/halle/18346"];
  for (const path of paths) {
    await page.goto(path);
    const main = await box(page, "main.page");
    const viewport = await page.evaluate(() => document.documentElement.clientWidth);
    expect.soft(main.width, path).toBe(960);
    expect.soft(Math.abs(main.x - (viewport - main.width) / 2), path).toBeLessThanOrEqual(1);
    const [panel, brand, foot] = [await box(page, "main .panel"), await box(page, ".brand"), await box(page, ".foot")];
    expect.soft(Math.abs(panel.x - brand.x), path).toBeLessThanOrEqual(1);
    expect.soft(foot.x, path).toBe(main.x);
  }
});
