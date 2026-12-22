import { expect, test } from "@playwright/test";
import { getArchiveIndex, getDataset } from "../src/data";
import { breakNote, roundLabel, roundParam, roundsOf } from "../src/lib/rounds";
import { hla, hlaRound } from "./data";

const cup = getDataset("oehb-cup-maenner")!;
const titles = "h2.round-title";

test.describe("whole season (improve-v3-orientation)", () => {
  test("the switch opens every round at the current one and leads back", async ({ page }) => {
    await page.goto("/hla-challenge-west/spielplan?runde=1");
    const nav = page.getByRole("navigation", { name: "Umfang des Spielplans" });
    await expect(nav.getByRole("link", { name: "Runde", exact: true })).toHaveAttribute("aria-current", "true");
    await nav.getByRole("link", { name: "Ganze Saison" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?runde=alle#runde-${hlaRound}$`));

    await expect(page.locator(titles)).toHaveCount(roundsOf(hla.matches).length);
    await expect(page.locator(".schedule-page .match")).toHaveCount(hla.matches.length);
    await expect(page.locator(titles).first()).toContainText(/^Runde 1 · \d\d\.\d\d\. – \d\d\.\d\d\.\d{4}/);
    await expect(page.locator(`${titles}[aria-current]`)).toHaveCount(1);
    const current = page.locator(`#runde-${hlaRound}`);
    await expect(current).toHaveAttribute("aria-current", "true");
    await expect(current).toBeInViewport();
    // Not hidden under the sticky tabs.
    await expect.poll(async () => {
      const tabs = (await page.locator(".tabs-wrap").boundingBox())!;
      return (await current.boundingBox())!.y >= tabs.y + tabs.height - 1;
    }).toBe(true);

    await nav.getByRole("link", { name: "Runde", exact: true }).click();
    await expect(page).toHaveURL(/\/spielplan$/);
    await expect(page.locator("#runde")).toHaveValue(String(hlaRound));
    await expect(page.locator(titles)).toHaveCount(0);
  });

  test("direct link without anchor starts at the top with the way to the current round", async ({ page }) => {
    await page.goto("/hla-challenge-west/spielplan?runde=alle");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole("link", { name: "Zur aktuellen Runde" }).click();
    await expect(page.locator(`#runde-${hlaRound}`)).toBeInViewport();
  });

  test("cup: headings are the stage names", async ({ page }) => {
    await page.goto("/oehb-cup-maenner/spielplan?runde=alle");
    const rounds = roundsOf(cup.matches);
    await expect(page.locator(titles)).toHaveCount(rounds.length);
    for (const r of rounds) await expect(page.locator(`#runde-${roundParam(cup.matches, r)}`)).toContainText(roundLabel(cup.matches, r));
  });

  test("no switch without matches", async ({ page }) => {
    await page.goto("/ooehv-s2-08-11-2026/spielplan?runde=alle");
    await expect(page.getByText("Keine Spiele auf nuLiga veröffentlicht")).toBeVisible();
    await expect(page.locator(".view-switch, .to-current")).toHaveCount(0);
  });

  test("archived season: switch, but no break note", async ({ page }) => {
    const { slug } = getArchiveIndex("25/26").find((e) => e.rounds > 0)!;
    await page.goto(`/${slug}/spielplan`);
    await page.getByRole("link", { name: "Ganze Saison" }).click();
    await expect(page.locator(titles)).toHaveCount(roundsOf(getDataset(slug)!.matches).length);
    await expect(page.locator(".break-note")).toHaveCount(0);
  });

  test("break note on the current round and the whole season only", async ({ page }) => {
    const pause = breakNote(hla.matches);
    const note = page.locator(".break-note");
    for (const url of ["/hla-challenge-west/spielplan", "/hla-challenge-west/spielplan?runde=alle"]) {
      await page.goto(url);
      await expect(note).toHaveCount(pause ? 1 : 0);
      if (pause) await expect(note).toHaveText(`Pause – nächste Runde ab ${pause.from.slice(8)}.${pause.from.slice(5, 7)}. Letzte Ergebnisse (Runde ${pause.lastRound})`);
    }
    await page.goto(`/hla-challenge-west/spielplan?runde=${hlaRound === 1 ? 2 : 1}`);
    await expect(note).toHaveCount(0);
  });
});

test.describe("whole season without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("switch and anchor work", async ({ page }) => {
    await page.goto("/hla-challenge-west/spielplan");
    await page.getByRole("link", { name: "Ganze Saison" }).click();
    await expect(page.locator(titles)).toHaveCount(roundsOf(hla.matches).length);
    await expect(page.locator(`#runde-${hlaRound}`)).toBeInViewport();
    await page.getByRole("link", { name: "Runde", exact: true }).click();
    await expect(page.locator("#runde")).toHaveValue(String(hlaRound));
  });
});
