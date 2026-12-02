import type { NextRequest } from "next/server";
import { error, json, requireAdmin } from "../../../../lib/server/auth";
import { invalidateCatalog } from "../../../../lib/server/catalog";
import { isCategorySlug } from "../../../../components/catalog-data";
import {
  CATEGORIES_MIGRATION_HINT,
  categoriesReady,
  deleteCategory,
  isCategoriesTableMissing,
  updateCategory,
  validateCategory,
} from "../../../../lib/server/categories";
import { db } from "../../../../lib/server/db";

/** Зміна категорії: назва, тексти, фото, порядок, «на головній», «прихована». Адреса не змінюється */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/admin/categories/[slug]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { slug } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const checked = validateCategory(body);
  if ("errors" in checked) return json({ error: "Перевірте поля форми", errors: checked.errors }, 400);
  try {
    const category = await updateCategory(db, slug, checked.value);
    if (!category) return error("Категорію не знайдено", 404);
    await invalidateCatalog();
    return json({ category });
  } catch (e) {
    if (isCategoriesTableMissing(e)) return error(CATEGORIES_MIGRATION_HINT, 409);
    throw e;
  }
}

const MAX_IDS = 3000;

/**
 * Перенесення товарів у цю категорію (список «Товари» → «Перенести показані»): { ids }.
 * Щогодинне оновлення постачальників категорію наявних товарів не змінює — перенесення лишається
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/admin/categories/[slug]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { slug } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === "string" && x.length <= 80))] : [];
  if (!ids.length) return error("Оберіть товари");
  if (ids.length > MAX_IDS) return error(`Не більше ${MAX_IDS} товарів за раз`);
  await categoriesReady();
  if (!isCategorySlug(slug)) return error("Категорію не знайдено", 404);
  const moved = await db.query(
    "update products set category = $2, updated_at = now() where id = any($1::text[]) and category <> $2 returning id",
    [ids, slug],
  );
  if (moved.length) await invalidateCatalog();
  return json({ moved: moved.length });
}

/** Видалення — лише порожньої категорії, доданої в адмінці */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/categories/[slug]">) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { slug } = await ctx.params;
  try {
    const result = await deleteCategory(db, slug);
    if (!result.ok) return error(result.error, result.status);
    await invalidateCatalog();
    return json({ ok: true });
  } catch (e) {
    if (isCategoriesTableMissing(e)) return error(CATEGORIES_MIGRATION_HINT, 409);
    // Товар з'явився в категорії між перевіркою й видаленням — зовнішній ключ не дав видалити
    if ((e as { code?: string })?.code === "23503") return error("У категорії є товари — спершу перенесіть їх в іншу категорію", 409);
    throw e;
  }
}
