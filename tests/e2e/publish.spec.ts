import { expect, test, type APIRequestContext } from "@playwright/test";
import { expectNoHorizontalScroll, helperAdminApi } from "./helpers";

/*
 * Режим «Оновити сайт кнопкою» (економія кредитів Netlify): зміна в адмінці одразу
 * в базі, але сторінка товару на сайті лишається попередньою, доки власник не натисне
 * «Оновити сайт». Режим спільний для всього сайту, тож цей файл — окремий проєкт
 * Playwright, що йде ПІСЛЯ решти тестів (вони перевіряють, що зміни видно одразу).
 */
test.describe.configure({ mode: "serial" });

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

const PRODUCT = {
  name: "Ліхтар Публікація Тест",
  brand: "Fenix",
  category: "lighting",
  price: 1500,
  stock: 5,
  specs: "300 лм",
  photo: "meadow",
  attrs: [["Яскравість", "300 лм"]],
};

let api: APIRequestContext;
let productUrl = "";
let productId = "";

test.beforeAll(async ({ baseURL }) => {
  api = await helperAdminApi(baseURL!);
  // Товар створюємо ще в режимі «одразу» — він на сайті з першого відкриття
  expect((await api.put("/api/admin/publish", { data: { mode: "auto" } })).ok()).toBe(true);
  const created = await api.post("/api/admin/products", { data: PRODUCT });
  expect(created.ok()).toBe(true);
  const { product } = await created.json();
  productId = product.id;
  productUrl = `/catalog/${product.category}/${product.id}`;
});

test.afterAll(async () => {
  await api.put("/api/admin/publish", { data: { mode: "auto" } });
  await api.patch(`/api/admin/products/${productId}`, { data: { hidden: true } });
  await api.dispose();
});

test("зміна ціни не видна на сайті до «Оновити сайт»; після — видна", async ({ browser, baseURL }) => {
  const site = await browser.newPage();
  await site.goto(`${baseURL}${productUrl}`);
  await expect(site.getByRole("main").getByText("1 500 ₴").first()).toBeVisible();

  const ctx = await browser.newContext({ storageState: await api.storageState() });
  const admin = await ctx.newPage();
  await admin.goto(`${baseURL}/admin`);
  const manual = admin.getByRole("radio", { name: /Кнопкою «Оновити сайт»/ });
  await manual.check();
  await expect(manual).toBeChecked();
  for (const viewport of VIEWPORTS) {
    await admin.setViewportSize(viewport);
    await expect(admin.getByRole("heading", { name: "Оновлення сайту" })).toBeVisible();
    await expectNoHorizontalScroll(admin);
  }
  await admin.setViewportSize(VIEWPORTS[0]);
  // Режим збережено на сервері
  await admin.reload();
  await expect(manual).toBeChecked();

  // Ціна прямо в списку товарів — смужка з'являється без перезавантаження сторінки
  await admin.goto(`${baseURL}/admin/products`);
  await admin.getByPlaceholder("Назва, бренд або код").fill(PRODUCT.name);
  const price = admin.getByLabel(`Ціна ${PRODUCT.name}`, { exact: true });
  await price.fill("1290");
  await Promise.all([
    admin.waitForResponse((r) => r.url().includes("/api/admin/products/") && r.request().method() === "PATCH" && r.ok()),
    price.press("Enter"),
  ]);
  const bar = admin.getByRole("region", { name: "Оновлення сайту" });
  await expect(bar).toContainText("На сайті ще не видно змін");

  // Смужка помітна й не ламає сторінку на ноутбуці, планшеті й телефоні
  for (const viewport of VIEWPORTS) {
    await admin.setViewportSize(viewport);
    await expect(bar.getByRole("button", { name: "Оновити сайт" })).toBeVisible();
    await expectNoHorizontalScroll(admin);
  }

  // Сторінка товару на сайті — ще попередня
  await site.goto(`${baseURL}${productUrl}`);
  await expect(site.getByRole("main").getByText("1 500 ₴").first()).toBeVisible();

  await bar.getByRole("button", { name: "Оновити сайт" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Сайт оновлено" })).toBeVisible();
  await expect(bar).toBeHidden();

  await expect(async () => {
    await site.goto(`${baseURL}${productUrl}`);
    await expect(site.getByRole("main").getByText("1 290 ₴").first()).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await ctx.close();
  await site.close();
});
