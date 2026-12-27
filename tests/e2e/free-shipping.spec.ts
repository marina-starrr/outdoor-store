import { expect, test } from "@playwright/test";
import { expectCartCount, expectNoHorizontalScroll } from "./helpers";

/*
 * Акція «безкоштовна доставка від 5000 ₴» (03.12.2026 – 03.01.2027): смуга вгорі сайту,
 * підказка «додайте ще…» в кошику, «Безкоштовно» в підсумку, блок на сторінці «Доставка».
 * Годинник браузера підмінений — тест не залежить від сьогоднішньої дати.
 */

const PROMO_DAY = new Date("2026-12-15T12:00:00+02:00");
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

test("під час акції: смуга про безкоштовну доставку на всіх екранах", async ({ page }) => {
  await page.clock.setFixedTime(PROMO_DAY);
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const bar = page.getByTestId("promo-bar");
    await expect(bar).toContainText("БЕЗКОШТОВНА ДОСТАВКА! З 03.12 до 03.01 на суму від 5000 грн");
    // Червоний фон, білий текст, гірлянда зверху й знизу
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(162, 7, 33)"); // #a20721 — відтінок, обраний власницею
    expect(await bar.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await bar.evaluate((el) => getComputedStyle(el, "::before").backgroundImage)).toContain("svg");
    // Бігучий рядок: стрічка рухається, у смузі — один рядок
    const track = bar.locator(".promo-marquee-track");
    expect(await track.evaluate((el) => getComputedStyle(el).animationName)).toBe("promo-marquee");
    expect((await bar.boundingBox())!.height, "смуга в один рядок").toBeLessThan(70);
    await expect(page.getByText("Доставка по всій Україні Новою поштою та Укрпоштою")).toHaveCount(0);
    // Шапка — темно-синя, як в адмін-панелі (не графітова)
    expect(await page.locator("header").first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(8, 44, 69)");
    await page.screenshot({ path: `test-results/promo-bar-${viewport.width}.png`, clip: { x: 0, y: 0, width: viewport.width, height: 160 } });
    await expectNoHorizontalScroll(page);
  }
  await page.getByTestId("promo-bar").click();
  await expect(page).toHaveURL("/delivery");

  // Анімації вимкнено в системі — замість бігучого рядка нерухомий напис
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Next тримає попередню сторінку прихованою в DOM — беремо видиму смугу
  const visibleBar = page.getByTestId("promo-bar").filter({ visible: true });
  await expect(visibleBar.locator(".promo-static")).toBeVisible();
  await expect(visibleBar.locator(".promo-marquee")).toBeHidden();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.getByTestId("free-shipping-callout")).toContainText("з 3 грудня 2026 до 3 січня 2027");
});

test("кошик: до 5000 ₴ — скільки лишилось, від 5000 ₴ — доставка безкоштовна", async ({ page }) => {
  await page.clock.setFixedTime(PROMO_DAY);
  await page.goto("/catalog/tents/np3"); // 4 890 ₴
  await page.getByRole("button", { name: /^Додати в кошик/ }).first().click();
  await expectCartCount(page, 1);

  await page.goto("/cart");
  const note = page.locator("main").getByTestId("free-shipping-note");
  await expect(note).toContainText("Додайте товарів ще на 110");
  await expect(page.locator("aside").getByText("За тарифами перевізника")).toBeVisible();

  await page.locator("main").getByRole("button", { name: "Збільшити кількість" }).first().click();
  await expectCartCount(page, 2);
  await expect(note).toContainText("Доставка безкоштовна");
  await expect(page.locator("aside").getByText("Безкоштовно", { exact: true })).toBeVisible();
  await expect(page.locator("aside").getByText("За тарифами перевізника")).toHaveCount(0);
});

test("після акції смуга й підказки — як раніше", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-04T00:00:01+02:00"));
  await page.goto("/");
  // Звичайний напис — нерухомо; до кінця січня ще святковий червоний (рішення власниці)
  const bar = page.getByTestId("promo-bar");
  await expect(bar).toHaveText("Доставка по всій Україні Новою поштою та Укрпоштою");
  await expect(bar).toHaveAttribute("data-color", "red");
  await expect(bar.getByTestId("promo-message")).toHaveCount(0);
  await page.goto("/delivery");
  await expect(page.getByText("Доставка — за тарифами перевізника", { exact: true })).toBeVisible();
  await expect(page.getByTestId("free-shipping-callout")).toHaveCount(0);
});

test("з 01.02.2027 звичайний напис — на синьому, без прикрас", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-02-01T00:00:01+02:00"));
  await page.goto("/");
  const bar = page.getByTestId("promo-bar");
  await expect(bar).toHaveText("Доставка по всій Україні Новою поштою та Укрпоштою");
  await expect(bar).toHaveAttribute("data-color", "blue");
  expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(6, 126, 183)");
  await expect(bar.getByTestId("promo-sprig")).toHaveCount(0);
});
