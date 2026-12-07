import { beforeAll, describe, expect, it, vi } from "vitest";
import { addressExists } from "../../proxy";
import { loadCatalog } from "../../app/lib/server/catalog";
import { resetProductUrls } from "../../app/lib/server/product-urls";
import * as db from "../../app/lib/server/db";
import { dbQuery } from "./helpers";

/*
 * proxy.ts: справжній 404 для неіснуючих категорій і товарів.
 * 07.12.2026 на Netlify proxy не міг звернутися до бази — і категорії, додані в адмінці,
 * віддавали 404. Тепер без бази адреса пропускається, сторінка перевіряє сама
 */

let product = "";
beforeAll(async () => {
  const [p] = await loadCatalog();
  product = `/catalog/${p.category}/${p.id}`;
  await dbQuery(
    "insert into categories (slug, name, title, subtitle, position, featured, hidden) values ('proxy-nova', 'Нова', 'Нова', '', 90, false, false) on conflict do nothing",
  );
  resetProductUrls();
});

describe("proxy: чи є така адреса", () => {
  it("категорії з бази (і додані в адмінці) — є; вигадані — ні", async () => {
    expect(await addressExists("/catalog/proxy-nova")).toBe(true);
    expect(await addressExists(product)).toBe(true);
    expect(await addressExists("/catalog/vyhadana")).toBe(false);
    expect(await addressExists("/catalog/tents/nemaie-takoho")).toBe(false);
    expect(await addressExists(`${product}/zaiva-chastyna`)).toBe(false);
  });

  it("база недоступна — не ховаємо адресу (null), і хвилину не пробуємо знову", async () => {
    resetProductUrls();
    const spy = vi.spyOn(db, "sql").mockRejectedValue(new Error("no TCP in this runtime"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await addressExists("/catalog/proxy-nova")).toBeNull();
    const calls = spy.mock.calls.length;
    expect(await addressExists("/catalog/vyhadana")).toBeNull();
    expect(spy.mock.calls.length).toBe(calls);
    vi.restoreAllMocks();
    delete (globalThis as { __fcProxyDbDownUntil?: number }).__fcProxyDbDownUntil;
    resetProductUrls();
    expect(await addressExists("/catalog/proxy-nova")).toBe(true);
  });
});
