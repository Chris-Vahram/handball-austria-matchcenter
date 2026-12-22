import { expect, test } from "@playwright/test";

test.describe("Bewerbe at national scale (expand-v3-austria)", () => {
  test("directory → Verband → Bewerb; coverage line; empty Verband says so", async ({ page }) => {
    await page.goto("/bewerbe");
    await expect(page.locator(".scope")).toContainText(/\d+ Bewerbe aus nuLiga/);
    await expect(page.locator("section[aria-label=Verbände] .comp-list li")).toHaveCount(12);
    await page.locator("#ooehv a").click();
    await expect(page).toHaveURL(/\/bewerbe\/ooehv$/);
    await expect(page.locator("h1")).toHaveText("OÖHV – Oberösterreich");
    await expect(page.locator("h2").first()).toHaveText("Männer");
    await page.goto("/bewerbe/shv");
    await expect(page.locator(".empty")).toContainText("keine Bewerbe");
    expect((await page.goto("/bewerbe/xyz"))?.status()).toBe(404);
  });

  test("short name as title on every screen, full nuLiga name small under it", async ({ page }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/hla-challenge-west");
      await expect(page.locator("h1")).toHaveText("HLA Challenge West · Hauptrunde");
      await expect(page.locator(".source-name")).toBeVisible();
      await expect(page.locator(".source-name")).toHaveText("MEHRLEBEN HLA CHALLENGE West Hauptrunde powered by Finanzfuchsgruppe");
      await expect(page.locator(".verband")).toHaveText("ÖHB");
    }
  });

  test("ÖHB page: league heading with the sponsor small, region, phase row, unique ids", async ({ page }) => {
    await page.goto("/bewerbe/oehb");
    const league = page.locator("section[aria-labelledby=hla-challenge]");
    await expect(league.locator("h2")).toHaveText("HLA Challenge MEHRLEBEN … powered by Finanzfuchsgruppe");
    await expect(league.locator("h2 small")).toHaveText("MEHRLEBEN … powered by Finanzfuchsgruppe");
    await expect(league.locator("h3")).toHaveText("West");
    await expect(league.locator("#hla-challenge-west strong")).toHaveText("Hauptrunde");
    const ids = await page.locator("[id]").evaluateAll((all) => all.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("Verband page fits 390 px without horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ["/bewerbe", "/bewerbe/oehb", "/bewerbe/ooehv"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
  });

  test("suggestions come from the server, at most 8", async ({ request }) => {
    const res = await request.get("/suche/vorschlaege?q=tr");
    const list = await res.json();
    expect(Array.isArray(list)).toBe(true);
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(8);
    expect((await request.get("/suche/index.json")).status()).toBe(404);
  });

  test("a cup without table opens on its Spielplan, without Tabelle tab", async ({ page }) => {
    await page.goto("/oehb-cup-maenner");
    await expect(page).toHaveURL(/\/oehb-cup-maenner\/spielplan$/);
    await expect(page.locator(".tabs a")).not.toContainText(["Tabelle"]);
    await expect(page.locator(".tabs a").first()).toHaveText("Spielplan");
    await expect(page.locator("#spielplan .match").first()).toBeVisible();
    // Knockout stages by name, in bracket order; stable stage links (add-archive-cups-density).
    const options = await page.locator("#runde option").allTextContents();
    expect(options.map((o) => o.split(" · ")[0])).toEqual(["1. Runde", "2. Runde"]);
    await page.goto("/oehb-cup-maenner/spielplan?runde=1-runde");
    await expect(page.locator("#runde")).toHaveValue("1-runde");
    await expect(page.getByRole("link", { name: "2. Runde" })).toBeVisible();
    await expect(page.locator(".foot .pdf")).toHaveCount(0);
  });

  test("a tournament day without matches is listed and says so (owner 1a)", async ({ page }) => {
    await page.goto("/bewerbe/ooehv");
    const row = page.locator("#ooehv-s2-08-11-2026");
    await expect(row).toContainText("S2 - 08.11.2026");
    await expect(row).toContainText("Keine Spiele auf nuLiga veröffentlicht");
    await row.getByRole("link").click();
    await expect(page).toHaveURL(/\/ooehv-s2-08-11-2026\/spielplan$/);
    await expect(page.locator("#spielplan .empty")).toHaveText("Keine Spiele auf nuLiga veröffentlicht.");
  });

  test("unknown pages answer 404 in German with a way back (pre-mortem)", async ({ page }) => {
    expect((await page.goto("/gibt-es-nicht"))?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Seite nicht gefunden");
    await expect(page.getByRole("link", { name: "Alle Bewerbe" })).toHaveAttribute("href", "/bewerbe");
  });
});
