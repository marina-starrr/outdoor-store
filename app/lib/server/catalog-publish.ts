import "server-only";
import { bumpCatalogVersion } from "./catalog-snapshot";
import { invalidateCatalog } from "./catalog";
import { sql } from "./db";
import { resetProductUrls } from "./product-urls";
import { isSettingsTableMissing, loadSetting, saveSetting } from "./site-settings";

/*
 * Коли зміни каталогу (адмінка, постачальники, замовлення, відгуки) потрапляють на сайт.
 *
 * Кожне скидання кешу (invalidateCatalog) позначає застарілими ВСІ сторінки сайту, і
 * кожна наступна сторінка, яку відкриває відвідувач чи пошуковий робот, збирається
 * наново — це головна витрата кредитів Netlify (Functions compute). 10 збережень в
 * адмінці = 10 повних перезбірок сайту.
 *
 * Режими (адмінка → «Огляд» → «Оновлення сайту»; таблиця site_settings):
 * - "manual" (за замовчуванням) — зміна одразу в базі й в адмінці, у кошику й при
 *   оформленні замовлення (там ціни й залишки завжди свіжі), у знімку каталогу; готові
 *   сторінки сайту лишаються як були, доки адміністратор не натисне «Оновити сайт»
 *   (publishCatalog) або доки не спрацює нічне оновлення (/api/cron/publish).
 *   Скільки б змін не було — сторінки збираються наново один раз;
 * - "auto" — як раніше: кожна зміна одразу скидає кеш сторінок.
 *
 * Без таблиці site_settings (міграцію 20261203000000 не запущено) — завжди "auto".
 * FC_PUBLISH_DEFAULT=auto — режим за замовчуванням для тестів (там перевіряють, що зміна
 * видна одразу); "manual" перевіряють окремі тести, перемикаючи налаштування.
 */

export type PublishMode = "manual" | "auto";

/** Режим оновлення сайту */
export const PUBLISH_MODE_KEY = "catalog_publish_mode";
/** Час (ISO) першої зміни, якої ще не видно на сторінках сайту */
export const PUBLISH_PENDING_KEY = "catalog_pending_since";

const defaultMode = (): PublishMode => (process.env.FC_PUBLISH_DEFAULT === "auto" ? "auto" : "manual");

export async function publishMode(): Promise<PublishMode> {
  const v = await loadSetting(PUBLISH_MODE_KEY).catch(() => null);
  return v === "auto" || v === "manual" ? v : defaultMode();
}

export async function setPublishMode(mode: PublishMode) {
  await saveSetting(PUBLISH_MODE_KEY, mode);
  // Перейшли на «одразу» — усе, що чекало, теж має з'явитися
  if (mode === "auto") await publishCatalog();
}

/** З якого часу на сайті не видно змін (null — усе опубліковано) */
export async function pendingSince(): Promise<string | null> {
  return loadSetting(PUBLISH_PENDING_KEY).catch(() => null);
}

/**
 * Каталог змінився. when — як для invalidateCatalog у режимі "auto"
 * ("background" — оновлення постачальників: сторінки перебудовуються у фоні)
 */
export async function catalogChanged(when: "now" | "background" = "now") {
  if ((await publishMode()) === "auto") return invalidateCatalog(when);
  try {
    // Час ПЕРШОЇ неопублікованої зміни: наступні його не перезаписують
    await sql(
      `insert into site_settings (key, value, updated_at) values ($1, $2, now())
       on conflict (key) do nothing`,
      [PUBLISH_PENDING_KEY, new Date().toISOString()],
    );
  } catch (e) {
    if (!isSettingsTableMissing(e)) console.error("[оновлення сайту] не вдалося позначити зміну", e);
    return invalidateCatalog(when);
  }
  // Знімок каталогу — свіжий (адмінка, кошик, сторінки, які збираються вперше);
  // список адрес — теж: прихований товар одразу 404, а не висить до оновлення
  await bumpCatalogVersion();
  resetProductUrls();
}

/**
 * Показати всі зміни на сайті: один раз скинути кеш сторінок.
 * - "now" — кнопка «Оновити сайт»: сторінки збираються наново при першому ж відкритті;
 * - "background" — нічне оновлення: відвідувач бачить попередню версію, нова збирається
 *   у фоні (без очікування понад 10 с на «холодному» сервері).
 * onlyPending — нічого не робити, якщо неопублікованих змін немає (нічне оновлення).
 * Повертає, чи скидали кеш.
 */
export async function publishCatalog(opts: { when?: "now" | "background"; onlyPending?: boolean } = {}): Promise<boolean> {
  let had = false;
  try {
    // Спершу знімаємо позначку: зміна, що прийде під час оновлення, поставить нову
    had = (await sql("delete from site_settings where key = $1 returning key", [PUBLISH_PENDING_KEY])).length > 0;
  } catch (e) {
    if (!isSettingsTableMissing(e)) throw e;
  }
  if (opts.onlyPending && !had) return false;
  await invalidateCatalog(opts.when ?? "now");
  return true;
}
