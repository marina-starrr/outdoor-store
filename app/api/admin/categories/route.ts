import type { NextRequest } from "next/server";
import { error, json, requireAdmin } from "../../../lib/server/auth";
import { catalogChanged } from "../../../lib/server/catalog-publish";
import {
  CATEGORIES_MIGRATION_HINT,
  createCategory,
  isCategoriesTableMissing,
  loadCategories,
  productCountsByCategory,
  validateCategory,
} from "../../../lib/server/categories";
import { db, tx } from "../../../lib/server/db";

/*
 * Категорії в адмін-панелі.
 * - GET  — усі категорії (зокрема приховані) і скільки в кожній товарів;
 * - POST — нова категорія (адреса — з назви).
 * Зміна й видалення — /api/admin/categories/<код>.
 */

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const [categories, counts, migrated] = await Promise.all([
    loadCategories(),
    productCountsByCategory(),
    db.query("select 1 from categories limit 1").then(() => true, (e) => (isCategoriesTableMissing(e) ? false : Promise.reject(e))),
  ]);
  return json({ categories, counts, migrated });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const checked = validateCategory(body);
  if ("errors" in checked) return json({ error: "Перевірте поля форми", errors: checked.errors }, 400);
  try {
    // Одна нова категорія за раз — щоб дві однакові назви не отримали ту саму адресу
    const category = await tx(async (q) => {
      await q.query("lock table categories in share row exclusive mode");
      return createCategory(q, checked.value);
    });
    await catalogChanged();
    return json({ category }, 201);
  } catch (e) {
    if (isCategoriesTableMissing(e)) return error(CATEGORIES_MIGRATION_HINT, 409);
    throw e;
  }
}
