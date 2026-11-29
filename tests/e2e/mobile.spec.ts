import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, helperAdminApi, register } from "./helpers";

const paths = ["/", "/catalog", "/catalog/tents", "/catalog/tents/np3", "/hits", "/cart", "/account", "/notifications", "/orders/track", "/about", "/contacts", "/delivery", "/returns", "/offer", "/privacy"];

test.describe("мобільна версія (390px)", () => {
  for (const path of paths) {
    test(`без горизонтальної прокрутки: ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expectNoHorizontalScroll(page);
    });
  }

  test("мобільне меню відкривається і веде на сторінки", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Відкрити меню" }).click();
    await page.getByRole("link", { name: "Доставка і оплата" }).first().click();
    await expect(page).toHaveURL("/delivery");
  });

  test("«Де моє замовлення?» — у мобільному меню (у шапці на телефоні місця немає)", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Відкрити меню" }).click();
    await page.locator("header nav").getByRole("link", { name: "Де моє замовлення?" }).click();
    await expect(page).toHaveURL("/orders/track");
  });

  test("Escape закриває мобільне меню і повертає фокус на кнопку", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Відкрити меню" }).click();
    const menuLink = page.locator("header nav").getByRole("link", { name: "Доставка і оплата" });
    await expect(menuLink).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menuLink).toBeHidden();
    await expect(page.getByRole("button", { name: "Відкрити меню" })).toBeFocused();
  });

  test("на товарі «Додати в кошик» в один рядок, «Схожі товари» гортаються вбік", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/catalog/tents/np3");
    const add = page.getByRole("button", { name: "Додати в кошик" }).first();
    const box = (await add.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(60);
    const cards = page.locator("section[aria-labelledby=related-title] article");
    await cards.first().scrollIntoViewIfNeeded();
    const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
    // Картки поруч (стрічка), а не одна під одною
    expect(Math.abs(a.y - b.y)).toBeLessThan(2);
    expect(b.x).toBeGreaterThan(a.x);
    await expectNoHorizontalScroll(page);
  });

  test("у шапці видно назву сайту", async ({ page }) => {
    await page.goto("/");
    const logo = page.locator("header").getByRole("link", { name: "На головну" });
    await expect(logo).toContainText("family");
    await expect(logo).toContainText("camping");
    await expect(logo.getByText("camping")).toBeVisible();
  });

  test("шапка вміщується навіть на вузькому екрані (360px)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await expectNoHorizontalScroll(page);
    const menu = (await page.getByRole("button", { name: "Відкрити меню" }).boundingBox())!;
    expect(menu.x + menu.width).toBeLessThanOrEqual(360);
  });

  test("стрічка під hero показує всі три переваги", async ({ page }) => {
    await page.goto("/");
    for (const text of ["Швидка доставка", "Гарантія якості", "Допомога у виборі"]) {
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }
  });

  for (const name of ["Категорії — гортайте вбік", "Хіти продажу — гортайте вбік"]) {
    test(`слайдер «${name.split(" —")[0]}» гортається вбік`, async ({ page }) => {
      await page.goto("/");
      const row = page.getByRole("region", { name });
      await row.scrollIntoViewIfNeeded();
      const cards = row.locator(":scope > *");
      const first = (await cards.nth(0).boundingBox())!;
      const second = (await cards.nth(1).boundingBox())!;
      // Картки стоять в один ряд, а не одна під одною
      expect(Math.abs(second.y - first.y)).toBeLessThan(2);
      expect(second.x).toBeGreaterThan(first.x);
      const { scrollWidth, clientWidth } = await row.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
      expect(scrollWidth).toBeGreaterThan(clientWidth);
      await row.evaluate((el) => el.scrollBy({ left: 400, behavior: "instant" }));
      await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      await expectNoHorizontalScroll(page);
    });
  }

  test("«Гарячі пропозиції» та «Нещодавно переглянуті» в каталозі — слайдери", async ({ page }) => {
    // Історія переглядів — щоб блок «Нещодавно переглянуті» з'явився
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem("family-camping-recent", JSON.stringify(["np3", "bp-trail45", "sb-alpine"])),
    );
    await page.goto("/catalog");
    for (const name of ["Гарячі пропозиції — гортайте вбік", "Нещодавно переглянуті — гортайте вбік"]) {
      const row = page.getByRole("region", { name });
      await row.scrollIntoViewIfNeeded();
      const cards = row.locator(":scope > *");
      expect(await cards.count(), name).toBeGreaterThan(1);
      const first = (await cards.nth(0).boundingBox())!;
      const second = (await cards.nth(1).boundingBox())!;
      expect(Math.abs(second.y - first.y), name).toBeLessThan(2);
      const { scrollWidth, clientWidth } = await row.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
      expect(scrollWidth, name).toBeGreaterThan(clientWidth);
    }
    await expectNoHorizontalScroll(page);
  });

  test("футер: «Каталог» і «Покупцям» у дві колонки", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    const catalog = (await footer.getByRole("heading", { name: "Каталог" }).boundingBox())!;
    const buyers = (await footer.getByRole("heading", { name: "Покупцям" }).boundingBox())!;
    expect(Math.abs(catalog.y - buyers.y)).toBeLessThan(2);
    expect(buyers.x).toBeGreaterThan(catalog.x + catalog.width);
  });

  test("тап по логотипу на головній повертає на початок", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, 2000));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
    await page.locator("header").getByRole("link", { name: "На головну" }).tap();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page).toHaveURL("/");
  });

  test("нові сповіщення: крапка на профілі та пункт у меню", async ({ page, baseURL }) => {
    const api = await helperAdminApi(baseURL!);
    const setStock = (stock: number) => api.patch("/api/admin/products/hm-single", { data: { stock } });

    await register(page, "Тарас");
    await setStock(0);
    expect((await page.request.post("/api/stock-alerts", { data: { productId: "hm-single" } })).ok()).toBe(true);
    await setStock(9);
    await api.dispose();

    await page.goto("/");
    const profile = page.locator("header").getByRole("link", { name: /^Профіль:/ });
    // Дзвіночка на телефоні немає — замість нього крапка на профілі
    await expect(page.getByRole("link", { name: /^Сповіщення, нових:/ })).toBeHidden();
    await expect(profile.locator("span[aria-hidden]")).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.getByRole("button", { name: "Відкрити меню" }).click();
    const item = page.locator("header").getByRole("link", { name: /^Сповіщення/ });
    await expect(item).toContainText("1");
    await item.click();
    await expect(page).toHaveURL("/notifications");
    await expect(page.getByTestId("notifications")).toContainText("знову в наявності");
    await expect(profile.locator("span[aria-hidden]")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });

  test("кнопка «Повідомити» на товарі без наявності — в один рядок, підказка видна повністю", async ({ page, baseURL }) => {
    const api = await helperAdminApi(baseURL!);
    await api.patch("/api/admin/products/ch5", { data: { stock: 0 } });
    await page.goto("/catalog/tents/ch5");
    const button = page.getByRole("main").getByRole("button", { name: /^Повідомити/ });
    const box = (await button.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(60); // один рядок (h-14)
    const icon = (await button.locator("svg").boundingBox())!;
    expect(icon.width).toBeGreaterThanOrEqual(19);
    await button.click();
    const toast = page.getByText("Увійдіть, щоб підписатися");
    await expect(toast).toBeVisible();
    expect(await toast.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await api.patch("/api/admin/products/ch5", { data: { stock: 8 } });
    await api.dispose();
  });

  test("список сортування вміщується в екран", async ({ page }) => {
    await page.goto("/catalog/tents");
    await page.getByRole("button", { name: /^Сортування:/ }).click();
    const box = (await page.getByRole("listbox").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.getByRole("option", { name: "Спочатку дешевші" }).click();
    await expect(page.getByRole("listbox")).toBeHidden();
  });
});
