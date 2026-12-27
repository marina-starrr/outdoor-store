import type { NextRequest } from "next/server";
import { FREE_SHIPPING_KEY, TOP_BAR_KEY, validatePromo } from "../../../lib/promo";
import { error, json, requireAdmin } from "../../../lib/server/auth";
import { tx } from "../../../lib/server/db";
import { SITE_SETTINGS_MIGRATION_HINT, invalidateSiteSettings, isSettingsTableMissing, loadPromo, saveSetting } from "../../../lib/server/site-settings";

/*
 * Адмінка → «Смужка й акції»: напис над сайтом і акція «безкоштовна доставка».
 * - GET — поточні налаштування (до першого збереження — значення за замовчуванням);
 * - PUT { topBar, freeShipping } — зберегти обидва; одразу на всіх сторінках
 *   (одне збереження = одна перебудова сайту, тож форма зберігає все разом).
 */

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  return json(await loadPromo());
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const { data, errors } = validatePromo(await req.json().catch(() => ({})));
  if (!data) return json({ error: "Перевірте поля форми", errors }, 400);
  try {
    await tx(async (q) => {
      await saveSetting(TOP_BAR_KEY, JSON.stringify(data.topBar), q);
      await saveSetting(FREE_SHIPPING_KEY, JSON.stringify(data.freeShipping), q);
    });
  } catch (e) {
    if (isSettingsTableMissing(e)) return error(SITE_SETTINGS_MIGRATION_HINT, 409);
    throw e;
  }
  invalidateSiteSettings(true);
  return json(data);
}
