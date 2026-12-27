import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll } from "./helpers";

/*
 * Новорічні прикраси (03.12.2026 – 31.01.2027) — малюнки, які обрала власниця:
 * падуб на краях смуги акції, ялинкова гілка між повтореннями тексту, кульки на
 * ниточках під шапкою сайту, три кульки в куті розділу категорій на головній.
 * Годинник браузера підмінений — тест не залежить від сьогоднішньої дати.
 */

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

/** Картинка справді завантажилась (а не порожня рамка) */
const loaded = (img: import("@playwright/test").Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);

test("у новорічний період — прикраси на всіх екранах, клікам не заважають", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:00+02:00"));
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const bar = page.getByTestId("promo-bar");
    await expect(bar.getByTestId("promo-sprig")).toHaveCount(2);
    await expect(bar.getByTestId("promo-sep").first()).toBeVisible();
    // Кульки під шапкою: на телефоні — по одній з кожного боку, на ширших екранах — чотири
    const hanging = page.locator("header").first().getByTestId("hanging-decor").locator("img").filter({ visible: true });
    await expect(hanging).toHaveCount(viewport.width < 768 ? 2 : 4);
    for (const img of await hanging.all()) await expect.poll(() => loaded(img)).toBe(true);
    expect(await page.getByTestId("hanging-decor").evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    const corner = page.getByTestId("corner-baubles");
    await corner.scrollIntoViewIfNeeded();
    await expect.poll(() => loaded(corner)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    // Сніг на банері головної — рухається й не заважає клікам
    const snow = page.getByTestId("snowfall");
    await expect(snow).toBeVisible();
    expect(await snow.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
    expect(await snow.locator(".snowflake").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("snow-fall");
    await expect(page.getByTestId("santa-hat")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: `test-results/holiday-${viewport.width}.png` });
  }
  // Сніг — лише на головній
  await page.goto("/catalog");
  await expect(page.getByTestId("snowfall").filter({ visible: true })).toHaveCount(0);

  // На інших сторінках ліворуч під шапкою — «хлібні крихти» й заголовок: кульки лише праворуч
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/catalog");
    const items = page.locator("header").first().getByTestId("hanging-decor").locator("img").filter({ visible: true });
    await expect(items).toHaveCount(viewport.width < 768 ? 1 : 2);
    for (const img of await items.all()) expect((await img.boundingBox())!.x).toBeGreaterThan(viewport.width / 2);
  }

  // Кульки не заважають: логотип і далі веде на головну
  await page.goto("/catalog");
  await page.getByRole("link", { name: "На головну" }).first().click();
  await expect(page).toHaveURL("/");
});

test("кульки не гойдаються й снігу немає, якщо в системі вимкнено анімації", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:00+02:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const item = page.getByTestId("hanging-decor").locator("img").first();
  expect(await item.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await expect(page.getByTestId("snowfall")).toBeHidden();
});

test("до кінця січня прикраси й червона смужка лишаються (уже без акції)", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-31T23:00:00+02:00"));
  await page.goto("/");
  await expect(page.getByTestId("hanging-decor")).toHaveCount(1);
  const bar = page.getByTestId("promo-bar");
  await expect(bar).toHaveAttribute("data-color", "red");
  await expect(bar.getByTestId("promo-sprig")).toHaveCount(2);
});

test("з 01.02.2027 прикрас немає", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-01T00:00:01+02:00"));
  await page.goto("/");
  await expect(page.getByTestId("hanging-decor")).toHaveCount(0);
  await expect(page.getByTestId("corner-baubles")).toHaveCount(0);
  await expect(page.getByTestId("snowfall")).toHaveCount(0);
  await expect(page.getByTestId("promo-sprig")).toHaveCount(0);
});
