import type { NextRequest } from "next/server";
import { error, json, requireAdmin } from "../../../lib/server/auth";
import { db } from "../../../lib/server/db";
import {
  HOME_HERO_KEY,
  SITE_SETTINGS_MIGRATION_HINT,
  invalidateSiteSettings,
  isSettingsTableMissing,
  isValidPhotoUrl,
  loadSetting,
  saveSetting,
} from "../../../lib/server/site-settings";

/*
 * Налаштування сайту в адмін-панелі («Головна сторінка»).
 * - GET — поточні значення і чи запущено міграцію;
 * - PUT { heroImage } — нове фонове фото головної; null — стандартне фото.
 */

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const [heroImage, migrated] = await Promise.all([
    loadSetting(HOME_HERO_KEY),
    db.query("select 1 from site_settings limit 1").then(() => true, (e) => (isSettingsTableMissing(e) ? false : Promise.reject(e))),
  ]);
  return json({ heroImage, migrated });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { heroImage?: unknown };
  const heroImage = typeof body.heroImage === "string" && body.heroImage.trim() ? body.heroImage.trim() : null;
  if (body.heroImage !== null && heroImage === null) return error("Надішліть адресу фото або null");
  if (heroImage && (heroImage.length > 2000 || !isValidPhotoUrl(heroImage))) return error("Невірна адреса фото");
  try {
    await saveSetting(HOME_HERO_KEY, heroImage);
  } catch (e) {
    if (isSettingsTableMissing(e)) return error(SITE_SETTINGS_MIGRATION_HINT, 409);
    throw e;
  }
  invalidateSiteSettings();
  return json({ heroImage });
}
