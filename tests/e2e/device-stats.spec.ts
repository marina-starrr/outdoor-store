import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, helperAdminApi } from "./helpers";

/*
 * Адмінка → «Огляд» → «Не рахувати цей пристрій»: позначка в браузері, за якою Umami
 * не рахує власницю як відвідувача (той самий ключ перевіряє скрипт Umami).
 */

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

test("перемикач «Не рахувати цей пристрій» запам'ятовується в браузері", async ({ browser, baseURL }) => {
  const api = await helperAdminApi(baseURL!);
  const ctx = await browser.newContext({ storageState: await api.storageState() });
  const admin = await ctx.newPage();
  await admin.goto(`${baseURL}/admin`);
  const toggle = admin.getByRole("checkbox", { name: "Не рахувати цей пристрій" });
  await expect(toggle).not.toBeChecked();
  await expect(admin.getByText("Цей пристрій зараз рахується як відвідувач.")).toBeVisible();

  for (const viewport of VIEWPORTS) {
    await admin.setViewportSize(viewport);
    await expect(toggle).toBeVisible();
    await expectNoHorizontalScroll(admin);
  }

  await toggle.check();
  await expect(admin.getByText("Цей пристрій у статистиці не враховується.")).toBeVisible();
  expect(await admin.evaluate(() => localStorage.getItem("umami.disabled"))).toBe("1");

  await admin.reload();
  await expect(toggle).toBeChecked();

  await toggle.uncheck();
  expect(await admin.evaluate(() => localStorage.getItem("umami.disabled"))).toBeNull();

  await ctx.close();
  await api.dispose();
});
