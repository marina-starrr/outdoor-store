import type { NextRequest } from "next/server";
import { error, json, requireAdmin } from "../../../lib/server/auth";
import { pendingSince, publishCatalog, publishMode, setPublishMode } from "../../../lib/server/catalog-publish";
import { SITE_SETTINGS_MIGRATION_HINT, isSettingsTableMissing } from "../../../lib/server/site-settings";

/*
 * Оновлення сайту після змін в адмінці (див. lib/server/catalog-publish.ts).
 * - GET  — режим і з якого часу є неопубліковані зміни;
 * - POST — «Оновити сайт»: показати всі зміни покупцям зараз;
 * - PUT { mode: "manual" | "auto" } — режим оновлення.
 */

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const [mode, pending] = await Promise.all([publishMode(), pendingSince()]);
  return json({ mode, pendingSince: mode === "manual" ? pending : null });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  await publishCatalog();
  return json({ mode: await publishMode(), pendingSince: null });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { mode?: unknown };
  if (body.mode !== "manual" && body.mode !== "auto") return error("Режим: manual або auto");
  try {
    await setPublishMode(body.mode);
  } catch (e) {
    if (isSettingsTableMissing(e)) return error(SITE_SETTINGS_MIGRATION_HINT, 409);
    throw e;
  }
  return json({ mode: body.mode, pendingSince: body.mode === "manual" ? await pendingSince() : null });
}
