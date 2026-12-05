import { beforeAll, describe, expect, it } from "vitest";
import { facetValues } from "../../app/components/catalog-facets";
import { seedProducts, withDerived, type Product } from "../../app/components/catalog-data";
import { knownProductIds } from "../../app/lib/server/auth";
import { insertProduct, loadCatalog, loadProducts } from "../../app/lib/server/catalog";
import * as adminProducts from "../../app/api/admin/products/route";
import * as productItem from "../../app/api/admin/products/[id]/route";
import * as adminSummary from "../../app/api/admin/summary/route";
import * as register from "../../app/api/auth/register/route";
import { call, dbQuery, markEmailVerified, sessionCookie } from "./helpers";

const ADMIN = "catalog-load-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN;

/*
 * Трафік бази (Supabase Free — 5 ГБ на місяць): каталог для сторінок читається
 * без описів (дві третини розміру), а перевірки кошика, відгуків, чату —
 * лише потрібних товарів, а не всього каталогу
 */

const base = seedProducts.map(withDerived).filter((p) => !p.hidden)[0];
const ID = "load-test-red-jacket";
const DESCRIPTION = "Тепла куртка для походів.\n\nКолір: червоний; розмір M.";

beforeAll(async () => {
  await loadCatalog();
  const p: Product = withDerived({ ...base, id: ID, name: "Куртка Тест Похідна", category: "clothing", description: DESCRIPTION, popularity: 990 });
  await insertProduct({ query: (text: string, params?: unknown[]) => dbQuery(text, params) } as never, p);
});

describe("каталог без описів", () => {
  it("у каталозі опису немає, але колір з опису для фільтра — є", async () => {
    const p = (await loadCatalog()).find((x) => x.id === ID)!;
    expect(p.description).toBeUndefined();
    expect(p.colorHint).toMatch(/^Колір: червоний/);
    expect(facetValues(p).color).toContain("Червоний");
  });

  it("адмінка й окремі товари — з описом", async () => {
    expect((await loadCatalog(undefined, { descriptions: true })).find((x) => x.id === ID)!.description).toBe(DESCRIPTION);
    const [one] = await loadProducts([ID], { descriptions: true });
    expect(one.description).toBe(DESCRIPTION);
    expect(await loadProducts([])).toEqual([]);
  });

  it("loadProducts повертає лише запитані товари", async () => {
    const list = await loadProducts([ID, base.id, "nemaie-takoho"]);
    expect(list.map((p) => p.id).sort()).toEqual([ID, base.id].sort());
  });
});

describe("адмінка без зайвого трафіку", () => {
  const withId = (handler: (req: never, ctx: { params: Promise<{ id: string }> }) => Promise<Response>, id: string) =>
    ((req: never) => handler(req, { params: Promise.resolve({ id }) })) as Parameters<typeof call>[0];
  let admin = "";
  beforeAll(async () => {
    admin = sessionCookie((await call(register.POST, { body: { firstName: "Власниця", email: ADMIN, phone: "", password: "camping2026" } })).res);
    await markEmailVerified(ADMIN);
  });

  it("«Товари»: список без описів (~5,6 → ~2 МБ), опис — окремо для редактора", async () => {
    const list = await call(adminProducts.GET as never, { method: "GET", cookie: admin });
    const p = (list.data.products as Product[]).find((x) => x.id === ID)!;
    expect(p.description).toBeUndefined();
    const one = await call(withId(productItem.GET, ID), { method: "GET", cookie: admin });
    expect(one.data).toEqual({ description: DESCRIPTION });
    expect((await call(withId(productItem.GET, "nemaie-takoho"), { method: "GET", cookie: admin })).status).toBe(404);
    expect((await call(withId(productItem.GET, ID), { method: "GET" })).status).toBe(401);
  });

  it("зведення адмінки — зі знімка каталогу, але актуальне після змін", async () => {
    const summary = async () => (await call(adminSummary.GET as never, { method: "GET", cookie: admin })).data.products as { lowStock: { id: string; stock: number }[] };
    await summary();
    const patched = await call(withId(productItem.PATCH, ID), { method: "PATCH", cookie: admin, body: { stock: 2 } });
    expect(patched.status).toBe(200);
    expect((await summary()).lowStock).toContainEqual(expect.objectContaining({ id: ID, stock: 2 }));
  });
});

describe("перевірка товарів з браузера", () => {
  it("лише передані id, рядки кошика теж; невідомі й приховані — відкидаються", async () => {
    const hidden = seedProducts.find((p) => p.hidden)?.id ?? "nemaie-takoho";
    const known = await knownProductIds([{ id: ID, qty: 1 }, { id: "nemaie-takoho", qty: 1 }], [base.id, hidden, 42]);
    expect([...known].sort()).toEqual([ID, base.id].sort());
    expect((await knownProductIds()).size).toBe(0);
    expect((await knownProductIds(ID)).has(ID)).toBe(true);
  });
});
