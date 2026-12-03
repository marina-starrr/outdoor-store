import "server-only";
import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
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

/** Скидає кеш налаштувань і готову головну сторінку — зміни видно одразу */
export function invalidateSiteSettings() {
  try {
    revalidateTag(SITE_SETTINGS_TAG, { expire: 0 });
    revalidatePath("/");
  } catch {
    /* поза запитом Next (напр. у модульних тестах) кешу немає */
  }
}
