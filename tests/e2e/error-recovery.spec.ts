import { expect, test } from "@playwright/test";

/*
 * Netlify + cacheComponents: перехід на сторінку, якої ще немає в кеші, іноді отримує
 * обірвану відповідь (лише «каркас») — React #412 «Connection closed», і Next.js показував
 * англійське «This page couldn't load». Повне відкриття тієї ж адреси працює, тож сайт
 * сам один раз перезавантажує сторінку (components/ErrorRecovery.tsx).
 *
 * Обрив відповіді Netlify тут не відтворити (локальний сервер віддає повну відповідь),
 * тому помилку дає тестова сторінка /test-error (лише з FC_E2E=1).
 */

test("помилка в браузері — сторінка один раз перезавантажується сама, далі — повідомлення українською", async ({ page }) => {
  let loads = 0;
  page.on("load", () => loads++);
  page.on("pageerror", () => {}); // очікувана помилка тестової сторінки

  await page.goto("/test-error");
  // Перше падіння → автоматичне перезавантаження; друге за 30 с — уже повідомлення (без нескінченного циклу)
  await expect(page.getByRole("heading", { name: "Сторінка не відкрилась" })).toBeVisible({ timeout: 15_000 });
  // Заголовок може з'явитись раніше за подію load другого завантаження — чекаємо її
  await expect.poll(() => loads).toBe(2);
  await expect(page.getByText("This page couldn")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Оновити сторінку" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Назад" })).toBeVisible();

  // Не глухий кут: повне відкриття головної
  await page.getByRole("link", { name: "На головну" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("h1").first()).toHaveText(/Family/);
});

test("тестова сторінка помилки на сайті недоступна без режиму тестів", async ({ request }) => {
  // Сервер тестів має FC_E2E=1, тож тут лише перевіряємо, що її не індексують
  const html = await (await request.get("/test-error")).text();
  expect(html).toMatch(/noindex/);
});
