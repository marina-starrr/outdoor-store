import { expect, test, type APIRequestContext } from "@playwright/test";
import { expectNoHorizontalScroll, helperAdminApi } from "./helpers";

/*
 * Адмінка → «Головна сторінка»: власник завантажує своє фонове фото головної —
 * і воно одразу на сайті; «Повернути стандартне фото» — знову фото за замовчуванням.
 */
test.describe.configure({ mode: "serial" });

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
});

test.afterAll(async () => {
  await api.put("/api/admin/site-settings", { data: { heroImage: null } });
  await api.dispose();
});

test("власник змінює фонове фото головної й повертає стандартне", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ storageState: await api.storageState() });
  const admin = await ctx.newPage();

  for (const viewport of VIEWPORTS) {
    await admin.setViewportSize(viewport);
    await admin.goto(`${baseURL}/admin/home`);
    await expect(admin.getByRole("heading", { name: "Фонове фото головної" })).toBeVisible();
    await expectNoHorizontalScroll(admin);
  }
  await expect(admin.getByText("Зараз — стандартне фото")).toBeVisible();

  await admin.getByLabel("Фонове фото головної").setInputFiles({ name: "hero.png", mimeType: "image/png", buffer: PNG });
  await expect(admin.getByRole("status").filter({ hasText: "Нове фото вже на головній сторінці" })).toBeVisible();
  await expect(admin.getByText("Зараз — ваше фото")).toBeVisible();
  const saved = (await (await api.get("/api/admin/site-settings")).json()).heroImage as string;
  expect(saved).toMatch(/-1600\.(webp|jpg)$/);

  const site = await browser.newPage();
  await site.goto(`${baseURL}/`);
  await expect(site.getByTestId("home-hero-image")).toHaveAttribute("src", saved);

  await admin.getByRole("button", { name: "Повернути стандартне фото" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Повернули стандартне фото" })).toBeVisible();
  await site.goto(`${baseURL}/`);
  await expect(site.getByTestId("home-hero-image")).toHaveAttribute("src", "/family-camping-winter.webp");

  await site.close();
  await ctx.close();
});
