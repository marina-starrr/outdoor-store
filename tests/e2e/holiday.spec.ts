import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./helpers";

/*
 * Новорічні прикраси (03.12.2026 – 14.01.2027): шапка Діда Мороза на логотипі,
 * кульки під шапкою сайту, гілочки на смузі акції, сніг на банері головної.
 * Годинник браузера підмінений — тест не залежить від сьогоднішньої дати.
 */

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

test("у новорічний період — прикраси на всіх екранах, клікам не заважають", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:00+02:00"));
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const header = page.locator("header").first();
    await expect(header.getByTestId("santa-hat")).toBeVisible();
    await expect(page.getByTestId("promo-bar").getByTestId("promo-sprig")).toHaveCount(2);
    // У бігучому рядку біля кожної сніжинки — дві гілочки
    const sep = page.getByTestId("promo-bar").getByTestId("promo-sep").first();
    await expect(sep.locator(".promo-mini-sprig")).toHaveCount(2);
    await expect(page.getByTestId("snowfall")).toBeVisible();
    // Кульки: на телефоні — по одній з кожного боку, на ширших екранах — більше
    const baubles = header.getByTestId("hanging-baubles").locator(".hanging-bauble").filter({ visible: true });
    await expect(baubles).toHaveCount(viewport.width < 768 ? 2 : 8);
    expect(await page.getByTestId("hanging-baubles").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `test-results/holiday-${viewport.width}.png` });
  }
  // Логотип під шапкою Діда Мороза так само веде на головну
  await page.goto("/catalog");
  await page.getByRole("link", { name: "На головну" }).first().click();
  await expect(page).toHaveURL("/");
});

test("сніг вимикається, якщо в системі вимкнено анімації", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:00+02:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("snowfall")).toBeHidden();
  await expect(page.locator("header").first().getByTestId("santa-hat")).toBeVisible();
});

test("після 14.01.2027 прикрас немає", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-15T00:00:01+02:00"));
  await page.goto("/");
  await expect(page.getByTestId("santa-hat")).toHaveCount(0);
  await expect(page.getByTestId("hanging-baubles")).toHaveCount(0);
  await expect(page.getByTestId("snowfall")).toHaveCount(0);
  await expect(page.getByTestId("promo-bar")).toHaveCount(0);
});
