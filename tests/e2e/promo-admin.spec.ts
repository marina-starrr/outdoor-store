import { expect, test, type APIRequestContext } from "@playwright/test";
import { DEFAULT_PROMO } from "../../app/lib/promo";
import { expectNoHorizontalScroll, helperAdminApi } from "./helpers";

/*
 * Адмінка → «Смужка й акції»: власниця міняє напис над сайтом (кілька написів по черзі,
 * колір, посилання, дати) і поріг безкоштовної доставки — і все одразу на сайті, без деплою.
 * Налаштування спільні для всього сайту, тож файл — в окремому проєкті Playwright,
 * що йде після решти тестів. Годинник браузера підмінений.
 */
test.describe.configure({ mode: "serial" });

const DAY = new Date("2026-12-20T12:00:00+02:00");
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

let api: APIRequestContext;

test.beforeAll(async ({ baseURL }) => {
  api = await helperAdminApi(baseURL!);
  await api.put("/api/admin/promo", { data: DEFAULT_PROMO });
});

test.afterAll(async () => {
  await api.put("/api/admin/promo", { data: DEFAULT_PROMO });
  await api.dispose();
});

test("власниця міняє написи, колір і поріг акції — сайт показує нове", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ storageState: await api.storageState() });
  await ctx.clock.setFixedTime(DAY);
  const admin = await ctx.newPage();
  await admin.goto(`${baseURL}/admin/promo`);
  await expect(admin.getByRole("heading", { name: "Написи над сайтом" })).toBeVisible();

  for (const viewport of VIEWPORTS) {
    await admin.setViewportSize(viewport);
    await expect(admin.getByRole("button", { name: "Зберегти" })).toBeVisible();
    await expectNoHorizontalScroll(admin);
    await admin.screenshot({ path: `test-results/admin-promo-${viewport.width}.png`, fullPage: true });
  }
  await admin.setViewportSize(VIEWPORTS[0]);

  const preview = admin.getByTestId("top-bar-preview");
  await expect(preview.getByTestId("promo-bar")).toContainText("БЕЗКОШТОВНА ДОСТАВКА!");
  await expect(admin.getByTestId("free-shipping-status")).toHaveText("Діє зараз, до 3 січня");

  // Перший напис — новий текст; другий — з посиланням на «Хіти»
  const first = admin.getByRole("listitem", { name: "Напис 1" });
  await first.getByLabel("Текст", { exact: true }).fill("З 03.12 до 10.01 на суму від 3000 грн");
  await first.getByLabel("до (включно)").fill("2027-01-10");
  await admin.getByRole("button", { name: "+ Додати напис" }).click();
  const second = admin.getByRole("listitem", { name: "Напис 2" });
  await second.getByLabel(/^Виділений текст/).fill("ХІТИ СЕЗОНУ");
  await second.getByLabel("Текст", { exact: true }).fill("Подивіться, що беруть найчастіше");
  await second.getByLabel("Куди веде клік").fill("/hits");
  await admin.getByText("Зелений", { exact: true }).click();
  await expect(admin.getByText("Є незбережені зміни.")).toBeVisible();

  // Попередній перегляд — одразу, ще до збереження
  await expect(preview.getByTestId("promo-bar")).toHaveAttribute("data-color", "green");
  await expect(preview.getByTestId("promo-message")).toHaveCount(2);

  // Неправильне посилання — помилка біля поля, нічого не збережено
  await second.getByLabel("Куди веде клік").fill("javascript:alert(1)");
  await admin.getByRole("button", { name: "Зберегти" }).click();
  await expect(second.getByText("Адреса сторінки сайту (напр. /delivery) або посилання https://")).toBeVisible();
  await second.getByLabel("Куди веде клік").fill("/hits");

  // Акція: поріг 3000 ₴ до 10 січня
  await admin.getByLabel("Від суми, ₴").fill("3000");
  await admin.getByLabel("до (включно)").last().fill("2027-01-10");
  await expect(admin.getByTestId("free-shipping-status")).toHaveText("Діє зараз, до 10 січня");

  await admin.getByRole("button", { name: "Зберегти" }).click();
  await expect(admin.getByText("Збережено — смужка й умови акції вже на сайті.")).toBeVisible();

  // Сайт
  const site = await ctx.newPage();
  for (const viewport of VIEWPORTS) {
    await site.setViewportSize(viewport);
    await site.goto(`${baseURL}/`);
    const bar = site.getByTestId("promo-bar");
    await expect(bar).toHaveAttribute("data-color", "green");
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(31, 122, 69)");
    await expect(bar.getByTestId("promo-message")).toHaveCount(2);
    await expect(bar).toContainText("З 03.12 до 10.01 на суму від 3000 грн");
    await expect(bar).toContainText("ХІТИ СЕЗОНУ Подивіться, що беруть найчастіше");
    expect((await bar.boundingBox())!.height, "смуга в один рядок").toBeLessThan(70);
    await expectNoHorizontalScroll(site);
    await site.screenshot({ path: `test-results/promo-bar-green-${viewport.width}.png`, clip: { x: 0, y: 0, width: viewport.width, height: 140 } });
  }
  // Посилання напису «Хіти» (для клавіатури й читачів екрана — окремим посиланням)
  await expect(site.getByTestId("promo-bar").locator('.sr-only a[href="/hits"]')).toHaveCount(1);

  // Новий поріг — у підказці на сторінці доставки
  await site.goto(`${baseURL}/delivery`);
  await expect(site.getByTestId("free-shipping-callout")).toContainText("Безкоштовна доставка від 3 000 ₴");
  await expect(site.getByTestId("free-shipping-callout")).toContainText("до 10 січня 2027 включно");

  await ctx.close();
});

test("свій колір з палітри: текст підбирається сам", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ storageState: await api.storageState() });
  await ctx.clock.setFixedTime(DAY);
  const admin = await ctx.newPage();
  await admin.goto(`${baseURL}/admin/promo`);
  await admin.getByText("Свій колір", { exact: true }).click();
  await admin.getByLabel("Оберіть колір").fill("#ffd0e0");
  await expect(admin.getByText("Текст — темний, щоб його було добре видно")).toBeVisible();
  const preview = admin.getByTestId("top-bar-preview").getByTestId("promo-bar");
  await expect(preview).toHaveAttribute("data-color", "#ffd0e0");
  await admin.getByRole("button", { name: "Зберегти" }).click();
  await expect(admin.getByText("Збережено — смужка й умови акції вже на сайті.")).toBeVisible();

  const site = await ctx.newPage();
  for (const viewport of VIEWPORTS) {
    await site.setViewportSize(viewport);
    await site.goto(`${baseURL}/`);
    const bar = site.getByTestId("promo-bar");
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 208, 224)");
    expect(await bar.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(8, 44, 69)");
    await expectNoHorizontalScroll(site);
    await site.screenshot({ path: `test-results/promo-bar-custom-${viewport.width}.png`, clip: { x: 0, y: 0, width: viewport.width, height: 140 } });
  }
  await ctx.close();
});
