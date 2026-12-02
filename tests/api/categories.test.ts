import { beforeAll, describe, expect, it } from "vitest";
import * as categoriesApi from "../../app/api/admin/categories/route";
import * as categoryApi from "../../app/api/admin/categories/[slug]/route";
import * as productApi from "../../app/api/admin/products/[id]/route";
import * as register from "../../app/api/auth/register/route";
import { categoryBySlug, isCategorySlug, seedProducts, withDerived, type CategoryInfo, type Product } from "../../app/components/catalog-data";
import { categoriesReady, slugFromName } from "../../app/lib/server/categories";
import { insertProduct, listedProductIds, loadCatalog } from "../../app/lib/server/catalog";
import { categorySlugs, productUrls, resetProductUrls } from "../../app/lib/server/product-urls";
import { call, dbQuery, markEmailVerified, sessionCookie, uniqueEmail } from "./helpers";

/*
 * Категорії в адмін-панелі: додати, змінити (назва, фото, порядок, «на головній»),
 * приховати, перенести в неї товари, видалити порожню. Сайт бере категорії з бази.
 */

const ADMIN_EMAIL = "categories-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN_EMAIL;

let admin = "";
let customer = "";
const base = seedProducts.map(withDerived).filter((p) => !p.hidden)[0];

const withSlug =
  (handler: (req: never, ctx: { params: Promise<{ slug: string }> }) => Promise<Response>, slug: string) =>
  (req: never) =>
    handler(req, { params: Promise.resolve({ slug }) });

const list = (cookie = admin) =>
  call(categoriesApi.GET as never, { method: "GET", cookie }) as Promise<{
    status: number;
    data: { categories: CategoryInfo[]; counts: Record<string, number>; migrated: boolean };
  }>;
const create = (body: unknown, cookie = admin) => call(categoriesApi.POST, { body, cookie });
const patch = (slug: string, body: unknown, cookie = admin) => call(withSlug(categoryApi.PATCH, slug) as never, { method: "PATCH", body, cookie });
const remove = (slug: string, cookie = admin) => call(withSlug(categoryApi.DELETE, slug) as never, { method: "DELETE", cookie });
const move = (slug: string, ids: string[], cookie = admin) => call(withSlug(categoryApi.POST, slug) as never, { body: { ids }, cookie });

async function addProduct(id: string, category = "accessories") {
  const p: Product = withDerived({ ...base, id, name: `Товар ${id}`, category, stock: 3, inStock: true, popularity: 990 });
  await insertProduct({ query: (text: string, params?: unknown[]) => dbQuery(text, params) } as never, p);
}

const form = (name: string, extra: Record<string, unknown> = {}) => ({ name, title: "", subtitle: "", image: null, position: 50, featured: false, hidden: false, ...extra });

beforeAll(async () => {
  await loadCatalog();
  admin = sessionCookie((await call(register.POST, { body: { firstName: "Власник", email: ADMIN_EMAIL, phone: "", password: "camping2026" } })).res);
  await markEmailVerified(ADMIN_EMAIL);
  customer = sessionCookie((await call(register.POST, { body: { firstName: "Покупець", email: uniqueEmail(), phone: "", password: "camping2026" } })).res);
});

describe("категорії в адмінці", () => {
  it("лише адміністратор", async () => {
    expect((await list(customer)).status).toBe(403);
    expect((await create(form("Чужа"), customer)).status).toBe(403);
  });

  it("21 початкова категорія вже в базі (міграція), з кількістю товарів", async () => {
    const r = await list();
    expect(r.status).toBe(200);
    expect(r.data.migrated).toBe(true);
    const tents = r.data.categories.find((c) => c.slug === "tents")!;
    expect(tents).toMatchObject({ name: "Намети", builtin: true, featured: true });
    expect(tents.customImage).toBeUndefined();
    expect(r.data.counts.tents).toBeGreaterThan(0);
    expect(r.data.categories.filter((c) => c.builtin)).toHaveLength(21);
  });

  it("адреса — латиницею з назви, без повторів", () => {
    expect(slugFromName("Каремати й килимки")).toBe("karematy-i-kylymky");
    expect(slugFromName("!!!")).toBe("category");
  });

  it("нова категорія: адреса з назви, на сайті одразу є; однакова назва — інша адреса", async () => {
    const r = await create(form("Каремати й килимки", { subtitle: "Килимки для сну", featured: true }));
    expect(r.status).toBe(201);
    expect(r.data.category).toMatchObject({ slug: "karematy-i-kylymky", name: "Каремати й килимки", title: "Каремати й килимки", featured: true });

    const twin = await create(form("Каремати й килимки"));
    expect(twin.data.category.slug).toBe("karematy-i-kylymky-2");

    await categoriesReady();
    expect(isCategorySlug("karematy-i-kylymky")).toBe(true);
    expect(categoryBySlug["karematy-i-kylymky"].name).toBe("Каремати й килимки");
    resetProductUrls();
    expect((await categorySlugs()).has("karematy-i-kylymky")).toBe(true);
  });

  it("порожня назва чи невірне фото — помилка поля", async () => {
    const r = await create(form("  "));
    expect(r.status).toBe(400);
    expect(r.data.errors.name).toBeTruthy();
    const bad = await create(form("Фото", { image: "javascript:alert(1)" }));
    expect(bad.status).toBe(400);
    expect(bad.data.errors.image).toBeTruthy();
  });

  it("зміна початкової: назва й власне фото, адреса та сама", async () => {
    const r = await patch("hammocks", form("Гамаки й тенти", { image: "/api/uploads/abc-1600.webp", position: 8 }));
    expect(r.status).toBe(200);
    expect(r.data.category).toMatchObject({ slug: "hammocks", name: "Гамаки й тенти", image: "/api/uploads/abc-1600.webp", customImage: true, builtin: true });
    await categoriesReady();
    expect(categoryBySlug.hammocks.name).toBe("Гамаки й тенти");

    // Без власного фото — знову фото з сайту
    const back = await patch("hammocks", form("Гамаки", { position: 8 }));
    expect(back.data.category.customImage).toBeUndefined();
    expect(back.data.category.image).toMatch(/^https:\/\/images\.unsplash\.com\//);
  });

  it("перенесення товарів у категорію; щогодинне оновлення його не чіпає", async () => {
    await addProduct("cat-mat-1");
    await addProduct("cat-mat-2");
    const r = await move("karematy-i-kylymky", ["cat-mat-1", "cat-mat-2", "cat-nema"]);
    expect(r.status).toBe(200);
    expect(r.data.moved).toBe(2);
    const [row] = await dbQuery("select category from products where id = 'cat-mat-1'");
    expect(row.category).toBe("karematy-i-kylymky");
    resetProductUrls();
    expect((await productUrls())!.has("karematy-i-kylymky/cat-mat-1")).toBe(true);

    expect((await move("nema-takoi", ["cat-mat-1"])).status).toBe(404);
    expect((await move("karematy-i-kylymky", [])).status).toBe(400);
  });

  it("товар можна перенести і в картці товару", async () => {
    await addProduct("cat-mat-3", "tents");
    const r = await call((req) => productApi.PATCH(req, { params: Promise.resolve({ id: "cat-mat-3" }) }), {
      method: "PATCH",
      body: { ...base, id: undefined, name: "Товар cat-mat-3", category: "karematy-i-kylymky", stock: 3 },
      cookie: admin,
    });
    expect(r.status).toBe(200);
    expect(r.data.product.category).toBe("karematy-i-kylymky");
  });

  it("прихована категорія: немає на сайті, її товари покупці не бачать", async () => {
    const r = await patch("karematy-i-kylymky", form("Каремати й килимки", { hidden: true }));
    expect(r.data.category.hidden).toBe(true);
    await categoriesReady();
    expect((await listedProductIds(["cat-mat-1"])).has("cat-mat-1")).toBe(false);
    resetProductUrls();
    expect((await categorySlugs()).has("karematy-i-kylymky")).toBe(false);
    expect((await productUrls())!.has("karematy-i-kylymky/cat-mat-1")).toBe(false);

    await patch("karematy-i-kylymky", form("Каремати й килимки", { hidden: false }));
    await categoriesReady();
    expect((await listedProductIds(["cat-mat-1"])).has("cat-mat-1")).toBe(true);
  });

  it("видалення: початкову — ні, з товарами — ні, з відповідністю постачальника — ні, порожню — так", async () => {
    expect((await remove("tents")).status).toBe(400);

    const busy = await remove("karematy-i-kylymky");
    expect(busy.status).toBe(409);
    expect(busy.data.error).toMatch(/3 товар/);

    const [s] = await dbQuery(
      `insert into suppliers (name, feed_url, category_map, feed_categories) values ('Тест-постачальник', 'https://example.com/feed.xml', '{"7":"karematy-i-kylymky-2"}'::jsonb, '[]'::jsonb) returning id`,
    );
    const mapped = await remove("karematy-i-kylymky-2");
    expect(mapped.status).toBe(409);
    expect(mapped.data.error).toMatch(/Тест-постачальник/);
    await dbQuery("delete from suppliers where id = $1", [s.id]);

    expect((await remove("karematy-i-kylymky-2")).status).toBe(200);
    await categoriesReady();
    expect(isCategorySlug("karematy-i-kylymky-2")).toBe(false);
    expect((await remove("karematy-i-kylymky-2")).status).toBe(404);
  });

  it("невідома категорія в довіднику — заглушка «Інше», а не помилка", () => {
    expect(categoryBySlug["nema-takoi"].name).toBe("Інше");
  });
});
