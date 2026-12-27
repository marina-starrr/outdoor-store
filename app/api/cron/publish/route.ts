import type { NextRequest } from "next/server";
import { error, json } from "../../../lib/server/auth";
import { publishCatalog } from "../../../lib/server/catalog-publish";

/**
 * Нічне оновлення сайту: якщо за добу були зміни, яких покупці ще не бачать (адмінка без
 * кнопки «Оновити сайт», постачальники, замовлення, відгуки), — показати їх, скинувши кеш
 * сторінок ОДИН раз. Викликає pg_cron у Supabase після оновлення постачальників
 * (supabase/manual/cron-economy-2027-01.sql), з CRON_SECRET.
 * Сторінки перебудовуються у фоні: відвідувач не чекає.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return error("Unauthorized", 401);
  const published = await publishCatalog({ when: "background", onlyPending: true });
  return json({ ok: true, published });
}
