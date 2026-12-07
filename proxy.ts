import { NextResponse, type NextRequest } from "next/server";
import { seedProducts } from "./app/components/catalog-data";
import { categorySlugs, productUrls } from "./app/lib/server/product-urls";

/*
 * Справжній статус 404 для неіснуючих категорій і товарів.
 * Сторінки товарів передаються потоком (streaming), а потік завжди
 * починається зі статусу 200 — тому перевірку робимо тут, ДО рендеру,
 * як радить документація Next.js. Перевірка швидка: списки адрес кешуються.
 */

/** Поки таблиця товарів порожня — працює початковий каталог */
const seedUrls = new Set(seedProducts.filter((p) => !p.hidden).map((p) => `${p.category}/${p.id}`));

/*
 * На Netlify proxy не може звернутися до бази (07.12.2026: неіснуючий товар віддавав 200,
 * а категорії, додані в адмінці, — 404, бо запасним списком були лише 21 вбудована).
 * Тепер, якщо база недоступна, адресу НЕ ховаємо: сторінка сама перевіряє категорію
 * й товар і показує «не знайдено». Після першої невдачі хвилину не пробуємо знову —
 * щоб кожне відкриття сторінки не чекало на помилку з'єднання
 */
const RETRY_AFTER_MS = 60_000;
const g = globalThis as { __fcProxyDbDownUntil?: number };

/** Чи є така адреса; null — перевірити не вдалося (база недоступна) */
export async function addressExists(pathname: string): Promise<boolean | null> {
  const [, , slug, id, ...rest] = pathname.split("/");
  if (rest.length || !slug) return false;
  if ((g.__fcProxyDbDownUntil ?? 0) > Date.now()) return null;
  try {
    // Категорії — з бази: додані в адмінці відкриваються, приховані — 404
    if (!(await categorySlugs()).has(slug)) return false;
    if (id) return ((await productUrls()) ?? seedUrls).has(`${slug}/${decodeURIComponent(id)}`);
    return true;
  } catch (e) {
    g.__fcProxyDbDownUntil = Date.now() + RETRY_AFTER_MS;
    console.error("[proxy] не вдалося перевірити адресу — перевірить сама сторінка", e);
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const found = await addressExists(req.nextUrl.pathname);
  // null — база недоступна: пропускаємо, сторінка сама покаже «не знайдено»
  const exists = found !== false;
  if (exists) return NextResponse.next();
  // Шлях, якого немає в застосунку — Next віддає сторінку not-found зі статусом 404
  return NextResponse.rewrite(new URL("/__not-found", req.url));
}

export const config = {
  matcher: ["/catalog/:slug", "/catalog/:slug/:path*"],
};
