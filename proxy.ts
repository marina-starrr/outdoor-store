import { NextResponse, type NextRequest } from "next/server";
import { builtinCategories, seedProducts } from "./app/components/catalog-data";
import { categorySlugs, productUrls } from "./app/lib/server/product-urls";

/*
 * Справжній статус 404 для неіснуючих категорій і товарів.
 * Сторінки товарів передаються потоком (streaming), а потік завжди
 * починається зі статусу 200 — тому перевірку робимо тут, ДО рендеру,
 * як радить документація Next.js. Перевірка швидка: списки адрес кешуються.
 */

/** Якщо база недоступна — хоча б початкові категорії */
const builtinSlugs = new Set<string>(builtinCategories.map((c) => c.slug));
/** Поки таблиця товарів порожня — працює початковий каталог */
const seedUrls = new Set(seedProducts.filter((p) => !p.hidden).map((p) => `${p.category}/${p.id}`));

export async function proxy(req: NextRequest) {
  const [, , slug, id, ...rest] = req.nextUrl.pathname.split("/");
  let exists = !rest.length && !!slug;
  try {
    // Категорії — з бази: додані в адмінці відкриваються, приховані — 404
    if (exists) exists = (await categorySlugs()).has(slug);
    if (exists && id) exists = ((await productUrls()) ?? seedUrls).has(`${slug}/${decodeURIComponent(id)}`);
  } catch (e) {
    // База недоступна — не ховаємо сторінку за 404, вона сама покаже помилку
    console.error("[proxy] не вдалося перевірити адресу", e);
    exists = !rest.length && builtinSlugs.has(slug);
  }
  if (exists) return NextResponse.next();
  // Шлях, якого немає в застосунку — Next віддає сторінку not-found зі статусом 404
  return NextResponse.rewrite(new URL("/__not-found", req.url));
}

export const config = {
  matcher: ["/catalog/:slug", "/catalog/:slug/:path*"],
};
