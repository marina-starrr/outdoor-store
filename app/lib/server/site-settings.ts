import "server-only";
import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
import { DEFAULT_PROMO, FREE_SHIPPING_KEY, TOP_BAR_KEY, parsePromo, type PromoSettings } from "../promo";
import { db, type Queryable } from "./db";

/*
 * Налаштування сайту, які власник змінює в адмін-панелі (таблиця site_settings,
 * міграція 20261203000000_free_shipping_site_settings.sql). Поки що одне —
 * фонове фото головної сторінки (адмінка → «Головна сторінка»).
 *
 * Поки міграцію не запущено, таблиці немає — головна показує стандартне фото.
 */

export const SITE_SETTINGS_TAG = "site-settings";
export const SITE_SETTINGS_MIGRATION_HINT =
  "Спершу запустіть міграцію supabase/migrations/20261203000000_free_shipping_site_settings.sql у Supabase → SQL Editor";

/** Ключ фонового фото головної */
export const HOME_HERO_KEY = "home_hero_image";

/** Таблиці ще немає (міграцію не запущено) */
export const isSettingsTableMissing = (e: unknown) => (e as { code?: string })?.code === "42P01";

/** Значення налаштування (свіже з бази); null — не задано або таблиці ще немає */
export async function loadSetting(key: string, q: Queryable = db): Promise<string | null> {
  try {
    const [row] = await q.query("select value from site_settings where key = $1", [key]);
    return typeof row?.value === "string" && row.value ? row.value : null;
  } catch (e) {
    if (isSettingsTableMissing(e)) return null;
    throw e;
  }
}

/**
 * Фонове фото головної для сторінки (кешоване). Змінюється рідко — кеш живе довго
 * і скидається, щойно адміністратор зберігає нове фото (invalidateSiteSettings)
 */
export async function getHomeHeroImage(): Promise<string | null> {
  "use cache";
  cacheTag(SITE_SETTINGS_TAG);
  cacheLife({ stale: 300, revalidate: 86_400, expire: 7 * 86_400 });
  return loadSetting(HOME_HERO_KEY);
}

/** Адреса фото: завантажене в адмінці (/api/uploads/… чи сховище Supabase) або https-посилання */
export const isValidPhotoUrl = (v: string) => /^https:\/\/\S+$/.test(v) || /^\/api\/uploads\/[\w.-]+$/.test(v);

/** Зберігає налаштування; null — видаляє (повернення до стандартного) */
export async function saveSetting(key: string, value: string | null, q: Queryable = db) {
  if (value === null) await q.query("delete from site_settings where key = $1", [key]);
  else
    await q.query(
      `insert into site_settings (key, value, updated_at) values ($1, $2, now())
       on conflict (key) do update set value = excluded.value, updated_at = now()`,
      [key, value],
    );
}

/** Смужка над сайтом і акція доставки — свіжі з бази (оформлення замовлення, адмінка) */
export async function loadPromo(q: Queryable = db): Promise<PromoSettings> {
  const [topBar, freeShipping] = await Promise.all([loadSetting(TOP_BAR_KEY, q), loadSetting(FREE_SHIPPING_KEY, q)]);
  return parsePromo(topBar, freeShipping);
}

/**
 * Смужка й акція для сторінок (кешовані; на кожній сторінці — у layout). Скидаються,
 * щойно адміністратор зберігає нові (invalidateSiteSettings). База недоступна —
 * значення за замовчуванням, але ненадовго: щоб збій не завис у кеші на добу
 */
export async function getPromo(): Promise<PromoSettings> {
  "use cache";
  cacheTag(SITE_SETTINGS_TAG);
  try {
    const promo = await loadPromo();
    cacheLife({ stale: 300, revalidate: 86_400, expire: 7 * 86_400 });
    return promo;
  } catch (e) {
    console.error("[налаштування] смужка й акція — за замовчуванням", e);
    cacheLife({ stale: 60, revalidate: 60, expire: 300 });
    return DEFAULT_PROMO;
  }
}

/**
 * Скидає кеш налаштувань — зміни видно одразу.
 * everywhere — налаштування на всіх сторінках (смужка над сайтом); інакше — лише головна
 */
export function invalidateSiteSettings(everywhere = false) {
  try {
    revalidateTag(SITE_SETTINGS_TAG, { expire: 0 });
    if (everywhere) revalidatePath("/", "layout");
    else revalidatePath("/");
  } catch {
    /* поза запитом Next (напр. у модульних тестах) кешу немає */
  }
}
