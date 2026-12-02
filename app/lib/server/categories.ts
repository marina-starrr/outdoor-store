import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  DEFAULT_CATEGORY_IMAGE,
  builtinCategories,
  setCategories,
  type CategoryInfo,
} from "../../components/catalog-data";
import { slugify } from "../admin-product";
import { CATALOG_LIFE, CATALOG_TAG } from "./catalog-cache";
import { db, type Queryable, type Row } from "./db";

/*
 * Категорії в базі (таблиця categories, міграція 20261202000000_categories.sql).
 * - getCategories()   — кешований список для сторінок (тег 'catalog', як і товари);
 * - categoriesReady() — те саме + оновлює довідник у catalog-data (categoryBySlug тощо);
 *   викликається перед кодом, що читає довідник синхронно.
 * - createCategory / updateCategory / deleteCategory — для адмін-панелі; після них
 *   викликається invalidateCatalog(), щоб сторінки й меню оновились.
 *
 * Поки міграцію не запущено, таблиці немає — сайт працює з 21 вбудованою категорією.
 */

const BUILTIN = new Map(builtinCategories.map((c) => [c.slug, c]));

/** Таблиці ще немає (міграцію не запущено) */
const isMissingTable = (e: unknown) => (e as { code?: string })?.code === "42P01";
export const CATEGORIES_MIGRATION_HINT =
  "Спершу запустіть міграцію supabase/migrations/20261202000000_categories.sql у Supabase → SQL Editor";

/** Рядок таблиці → категорія; без власного фото — фото з коду (вбудовані) або загальне */
export function categoryFromRow(r: Row): CategoryInfo {
  const builtin = BUILTIN.get(r.slug);
  const image = typeof r.image === "string" && r.image ? r.image : null;
  return {
    slug: r.slug,
    name: r.name,
    title: r.title || r.name,
    subtitle: r.subtitle ?? "",
    image: image ?? builtin?.image ?? DEFAULT_CATEGORY_IMAGE,
    popularity: Number(r.position),
    featured: r.featured === true || undefined,
    hidden: r.hidden === true || undefined,
    customImage: image ? true : undefined,
    // Окреме фото головної — лише поки власник не завантажив своє
    homeImage: image ? undefined : builtin?.homeImage,
    homeAlt: image ? undefined : builtin?.homeAlt,
    builtin: builtin ? true : undefined,
  };
}

/** Усі категорії з бази (свіжі), зокрема приховані */
export async function loadCategories(q: Queryable = db): Promise<CategoryInfo[]> {
  try {
    const rows = await q.query("select slug, name, title, subtitle, image, position, featured, hidden from categories order by position, name");
    return rows.length ? rows.map(categoryFromRow) : builtinCategories;
  } catch (e) {
    if (isMissingTable(e)) return builtinCategories;
    throw e;
  }
}

/** Кешований список для сторінок — скидається разом з каталогом (invalidateCatalog) */
export async function getCategories(): Promise<CategoryInfo[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife(CATALOG_LIFE);
  return loadCategories();
}

/**
 * Категорії з бази в довіднику catalog-data — перед синхронним categoryBySlug / categories.
 * q — з'єднання транзакції, якщо викликається всередині неї: інакше читання через окреме
 * з'єднання чекало б на саму транзакцію (вбудована база має одне з'єднання)
 */
export async function categoriesReady(q: Queryable = db): Promise<CategoryInfo[]> {
  // Модульні тести викликають маршрути без Next — кешу ('use cache') там немає, читаємо базу напряму
  const list = q !== db || process.env.VITEST ? await loadCategories(q) : await getCategories();
  setCategories(list);
  return list;
}

/* ---------- Адмін-панель ---------- */

export type CategoryInput = {
  name: string;
  title: string;
  subtitle: string;
  /** null — без власного фото */
  image: string | null;
  position: number;
  featured: boolean;
  hidden: boolean;
};

/** Адреса категорії з назви: «Каремати й килимки» → karematy-i-kylymky (як коди товарів) */
export const slugFromName = (name: string) => slugify(name) || "category";

/** Перевірка полів з адмінки. Повертає помилки за полями або очищені дані */
export function validateCategory(body: Record<string, unknown>): { errors: Record<string, string> } | { value: CategoryInput } {
  const errors: Record<string, string> = {};
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const name = text(body.name, 60);
  if (!name) errors.name = "Вкажіть назву категорії";
  const image = typeof body.image === "string" && body.image.trim() ? body.image.trim() : null;
  if (image && !/^https:\/\/\S+$/.test(image) && !/^\/api\/uploads\/[\w.-]+$/.test(image)) errors.image = "Невірна адреса фото";
  const position = Math.round(Number(body.position));
  if (!Number.isFinite(position) || position < 0 || position > 10_000) errors.position = "Порядок — число від 0 до 10000";
  if (Object.keys(errors).length) return { errors };
  return {
    value: {
      name,
      title: text(body.title, 120),
      subtitle: text(body.subtitle, 300),
      image,
      position,
      featured: body.featured === true,
      hidden: body.hidden === true,
    },
  };
}

const COLUMNS = "slug, name, title, subtitle, image, position, featured, hidden";

/** Нова категорія. Адреса — з назви; якщо така вже є — з номером (-2, -3…) */
export async function createCategory(q: Queryable, input: CategoryInput): Promise<CategoryInfo> {
  const base = slugFromName(input.name);
  const taken = new Set(
    (await q.query("select slug from categories where slug = $1 or slug like $2", [base, `${base}-%`])).map((r) => r.slug as string),
  );
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base.slice(0, 36)}-${i}`;
  const [row] = await q.query(
    `insert into categories (slug, name, title, subtitle, image, position, featured, hidden)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning ${COLUMNS}`,
    [slug, input.name, input.title, input.subtitle, input.image, input.position, input.featured, input.hidden],
  );
  return categoryFromRow(row);
}

/** Зміна категорії (адреса лишається та сама — посилання на неї не ламаються). null — немає такої */
export async function updateCategory(q: Queryable, slug: string, input: CategoryInput): Promise<CategoryInfo | null> {
  const [row] = await q.query(
    `update categories set name = $2, title = $3, subtitle = $4, image = $5, position = $6, featured = $7, hidden = $8, updated_at = now()
     where slug = $1 returning ${COLUMNS}`,
    [slug, input.name, input.title, input.subtitle, input.image, input.position, input.featured, input.hidden],
  );
  return row ? categoryFromRow(row) : null;
}

/** Скільки товарів у кожній категорії (зокрема приховані товари) */
export async function productCountsByCategory(q: Queryable = db): Promise<Record<string, number>> {
  const rows = await q.query("select category, count(*)::int as n from products group by category");
  return Object.fromEntries(rows.map((r) => [r.category as string, Number(r.n)]));
}

/**
 * Видалення — лише порожньої категорії (товари спершу переносять в іншу).
 * Вбудовані категорії не видаляються: на них спираються фільтри й правила постачальників
 */
export async function deleteCategory(q: Queryable, slug: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (BUILTIN.has(slug)) return { ok: false, status: 400, error: "Початкові категорії не видаляються — їх можна приховати" };
  const [{ n }] = await q.query("select count(*)::int as n from products where category = $1", [slug]);
  if (Number(n) > 0) return { ok: false, status: 409, error: `У категорії ${n} товар(ів) — спершу перенесіть їх в іншу категорію` };
  // Постачальник кладе сюди нові товари — без категорії оновлення впало б
  const suppliers = await q.query(
    "select name from suppliers s where exists (select 1 from jsonb_each_text(s.category_map) e where e.value = $1)",
    [slug],
  );
  if (suppliers.length)
    return {
      ok: false,
      status: 409,
      error: `Цю категорію використовує постачальник «${suppliers.map((s) => s.name).join("», «")}» — спершу змініть відповідність категорій у «Постачальниках»`,
    };
  const deleted = await q.query("delete from categories where slug = $1 returning slug", [slug]);
  return deleted.length ? { ok: true } : { ok: false, status: 404, error: "Категорію не знайдено" };
}

export { isMissingTable as isCategoriesTableMissing };
