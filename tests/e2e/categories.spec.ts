import { expect, test, type APIRequestContext } from "@playwright/test";
import { expectNoHorizontalScroll, helperAdminApi } from "./helpers";

/*
 * Категорії в адмінці: власник додає категорію з фото й позначкою «на головній»,
 * переносить у неї товари зі списку «Товари» — і вона одразу є на сайті (меню, каталог,
 * головна, своя сторінка). Прихована категорія та її товари — 404.
 */
test.describe.configure({ mode: "serial" });

const NAME = "Каремати E2E";
const SLUG = "karematy-e2e";
// Різні моделі: товари, що відрізняються лише кольором, сайт об'єднує в один з вибором кольору
const ITEMS = [
  { id: "kylymok-e2e-qk77", name: "Килимок самонадувний E2E QK77" },
  { id: "karemat-e2e-qk78", name: "Каремат пінний E2E QK78" },
];
const SEARCH = "E2E QK7";
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

/** Невелике PNG-фото (браузер сам перетворить його у WebP перед завантаженням) */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAASUlEQVR4nAXBMQEAMAgEscpBBCIQwcx8Il4EMzMikNXkGedccMnBiWtuuWeMM8EkAyOmmWWeIUeBEoGEGi16RjkVVFJQoppa6gOvWzAhmc7MegAAAABJRU5ErkJggg==",
  "base64",
);

let api: APIRequestContext;

test.beforeAll(async ({ baseURL }) => {
  api = await helperAdminApi(baseURL!);
  for (const p of ITEMS) {
    const r = await api.post("/api/admin/products", {
      data: { ...p, brand: "Tramp", category: "accessories", price: 690, stock: 5, specs: "190 × 60 см", photo: "backpackGear", images: [], attrs: [] },
    });
    expect(r.ok()).toBe(true);
  }
});

test.afterAll(async () => {
  // Прибрати за собою: товари — назад, категорію — видалити
  await api.post("/api/admin/categories/accessories", { data: { ids: ITEMS.map((p) => p.id) } });
  await api.delete(`/api/admin/categories/${SLUG}`);
  await api.dispose();
});

test("власник додає категорію з фото й переносить у неї товари", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: await api.storageState() });
  const admin = await ctx.newPage();
  await admin.goto(`${baseURL}/admin/categories`);
  await expect(admin.getByTestId("admin-category-tents")).toContainText("Намети");

  await admin.getByRole("button", { name: "Додати категорію" }).first().click();
  const editor = admin.getByRole("form", { name: "Нова категорія" });
  await editor.getByLabel("Назва").fill(NAME);
  await editor.getByLabel("Короткий опис").fill("Килимки й каремати для сну в наметі.");
  await editor.getByLabel(/На головній/).check();
  await editor.getByLabel("Фото категорії").setInputFiles({ name: "kylymok.png", mimeType: "image/png", buffer: PNG });
  await expect(editor.getByRole("button", { name: "Прибрати фото" })).toBeVisible();
  await editor.getByRole("button", { name: "Додати категорію" }).click();
  await expect(admin.getByRole("status").filter({ hasText: `Категорію «${NAME}» додано` })).toBeVisible();
  const row = admin.getByTestId(`admin-category-${SLUG}`);
  await expect(row).toContainText("На головній");
  await expect(row).not.toContainText("Без свого фото");

  // Список «Товари»: пошук → «Перенести показані»
  await admin.goto(`${baseURL}/admin/products`);
  await admin.getByPlaceholder("Назва, бренд або код").fill(SEARCH);
  const mover = admin.getByTestId("move-to-category");
  await expect(mover).toContainText("Перенести показані (2)");
  await mover.getByLabel("Категорія, куди перенести показані товари").selectOption(SLUG);
  await mover.getByRole("button", { name: "Перенести" }).click();
  await mover.getByRole("button", { name: "Так, перенести" }).click();
  await expect(admin.getByRole("status").filter({ hasText: `Перенесено 2 тов. у «${NAME}»` })).toBeVisible();
  await expect(admin.getByTestId(`admin-product-${ITEMS[0].id}`)).toContainText(NAME);

  // Адмінка на планшеті й телефоні: список, редактор категорії, «Перенести показані» — без горизонтальної прокрутки
  for (const viewport of VIEWPORTS.slice(1)) {
    await admin.setViewportSize(viewport);
    await admin.goto(`${baseURL}/admin/products`);
    await admin.getByPlaceholder("Назва, бренд або код").fill(SEARCH);
    await expect(admin.getByTestId("move-to-category")).toBeVisible();
    await expectNoHorizontalScroll(admin);

    await admin.goto(`${baseURL}/admin/categories`);
    const own = admin.getByTestId(`admin-category-${SLUG}`);
    await expect(own).toBeVisible();
    await expectNoHorizontalScroll(admin);
    await own.getByRole("button", { name: "Редагувати" }).click();
    await expect(admin.getByRole("form", { name: `Категорія ${NAME}` })).toBeVisible();
    await expectNoHorizontalScroll(admin);
  }
  await ctx.close();
});

test("нова категорія на сайті: своя сторінка, каталог, головна — на ноутбуці, планшеті й телефоні", async ({ browser }) => {
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    expect((await page.goto(`/catalog/${SLUG}`))!.status()).toBe(200);
    await expect(page.locator("h1").filter({ visible: true })).toHaveText(NAME);
    await expect(page.getByText("Килимки й каремати для сну в наметі.").filter({ visible: true }).first()).toBeVisible();
    for (const p of ITEMS) await expect(page.getByRole("link", { name: p.name }).filter({ visible: true }).first()).toBeVisible();
    await expectNoHorizontalScroll(page);

    expect((await page.goto(`/catalog/${SLUG}/${ITEMS[0].id}`))!.status()).toBe(200);

    await page.goto("/catalog");
    await expect(page.locator(`a[href^="/catalog/${SLUG}"]`).filter({ visible: true }).first()).toBeVisible();

    await page.goto("/");
    const card = page.locator(`#categories a[href="/catalog/${SLUG}"]`);
    await expect(card).toContainText(NAME);
    // Власне фото категорії — з нашого сховища, а не стокове
    await expect(card.locator("img")).toHaveAttribute("src", /\/api\/uploads\//);
    await expectNoHorizontalScroll(page);
    await page.close();
  }
});

test("прихована категорія і її товари — 404, в адмінці лишаються", async ({ page }) => {
  const r = await api.patch(`/api/admin/categories/${SLUG}`, {
    data: { name: NAME, title: "", subtitle: "", image: null, position: 50, featured: true, hidden: true },
  });
  expect(r.ok()).toBe(true);
  expect((await page.goto(`/catalog/${SLUG}`))!.status()).toBe(404);
  expect((await page.goto(`/catalog/${SLUG}/${ITEMS[0].id}`))!.status()).toBe(404);
  await page.goto("/");
  await expect(page.locator(`#categories a[href="/catalog/${SLUG}"]`)).toHaveCount(0);

  const list = await (await api.get("/api/admin/categories")).json();
  expect(list.categories.find((c: { slug: string }) => c.slug === SLUG)).toMatchObject({ hidden: true });
  expect(list.counts[SLUG]).toBe(2);
});
