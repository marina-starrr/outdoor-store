import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Режим «Оновити сайт кнопкою» (lib/server/catalog-publish.ts): зміни одразу в базі й у
 * знімку каталогу, але кеш сторінок (revalidateTag / revalidatePath — це й коштує кредити
 * Netlify) скидається ОДИН раз: кнопкою в адмінці або нічним /api/cron/publish.
 */

const cache = vi.hoisted(() => ({ revalidateTag: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: () => {},
  revalidateTag: cache.revalidateTag,
  revalidatePath: cache.revalidatePath,
}));

import * as cronPublish from "../../app/api/cron/publish/route";
import * as publish from "../../app/api/admin/publish/route";
import * as productItem from "../../app/api/admin/products/[id]/route";
import * as register from "../../app/api/auth/register/route";
import { loadCatalog } from "../../app/lib/server/catalog";
import { catalogChanged } from "../../app/lib/server/catalog-publish";
import { loadCatalogViaSnapshot } from "../../app/lib/server/catalog-snapshot";
import { call, dbQuery, markEmailVerified, sessionCookie, uniqueEmail } from "./helpers";

const ADMIN_EMAIL = "publish-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN_EMAIL;
process.env.CRON_SECRET = "test-cron-secret";

const withParams = <P extends Record<string, string>>(
  handler: (req: never, ctx: { params: Promise<P> }) => Promise<Response>,
  params: P,
) => ((req: never) => handler(req, { params: Promise.resolve(params) })) as Parameters<typeof call>[0];

let admin = "";
let customer = "";
let productId = "";

const get = (cookie = admin) => call(publish.GET as never, { method: "GET", cookie });
const press = (cookie = admin) => call(publish.POST as never, { method: "POST", cookie });
const setMode = (mode: unknown, cookie = admin) => call(publish.PUT as never, { method: "PUT", body: { mode }, cookie });
const patchProduct = (body: object) => call(withParams(productItem.PATCH, { id: productId }), { method: "PATCH", cookie: admin, body });

const nightly = async (secret: string | null = "test-cron-secret") => {
  const { NextRequest } = await import("next/server");
  const res = await cronPublish.GET(
    new NextRequest("http://localhost:3000/api/cron/publish", { headers: secret ? { authorization: `Bearer ${secret}` } : {} }),
  );
  return { status: res.status, data: await res.json() };
};

/** Скільки разів скидали кеш сторінок */
const purges = () => cache.revalidateTag.mock.calls.length + cache.revalidatePath.mock.calls.length;
const snapshotPrice = async () => (await loadCatalogViaSnapshot()).find((p) => p.id === productId)!.price;

beforeAll(async () => {
  admin = sessionCookie((await call(register.POST, { body: { firstName: "Власник", email: ADMIN_EMAIL, phone: "", password: "camping2026" } })).res);
  await markEmailVerified(ADMIN_EMAIL);
  customer = sessionCookie((await call(register.POST, { body: { firstName: "Покупець", email: uniqueEmail(), phone: "", password: "camping2026" } })).res);
  productId = (await loadCatalog())[0].id;
});

beforeEach(() => {
  cache.revalidateTag.mockClear();
  cache.revalidatePath.mockClear();
});

describe("оновлення сайту: доступ", () => {
  it("лише адміністратор", async () => {
    expect((await get("")).status).toBe(401);
    expect((await get(customer)).status).toBe(403);
    expect((await press(customer)).status).toBe(403);
    expect((await setMode("manual", customer)).status).toBe(403);
  });

  it("нічне оновлення — лише з CRON_SECRET", async () => {
    expect((await nightly(null)).status).toBe(401);
    expect((await nightly("wrong")).status).toBe(401);
  });

  it("невідомий режим — 400", async () => {
    expect((await setMode("sometimes")).status).toBe(400);
  });
});

describe("режим «кнопкою»", () => {
  it("вмикається в адмінці; поки змін немає — смужки немає", async () => {
    const r = await setMode("manual");
    expect(r.status).toBe(200);
    expect(r.data).toEqual({ mode: "manual", pendingSince: null });
    expect((await get()).data).toEqual({ mode: "manual", pendingSince: null });
  });

  it("збереження товару: зміна в базі й у знімку, але кеш сторінок не скидається", async () => {
    await snapshotPrice(); // знімок зібрано до зміни
    expect((await patchProduct({ price: 4321 })).status).toBe(200);
    expect(purges()).toBe(0);
    expect(await snapshotPrice()).toBe(4321);
    const { pendingSince } = (await get()).data;
    expect(Date.now() - Date.parse(pendingSince)).toBeLessThan(60_000);
  });

  it("наступні зміни не зсувають час першої неопублікованої", async () => {
    const first = (await get()).data.pendingSince;
    await new Promise((r) => setTimeout(r, 10));
    await patchProduct({ price: 4322 });
    await catalogChanged("background"); // так робить оновлення постачальника
    expect(purges()).toBe(0);
    expect((await get()).data.pendingSince).toBe(first);
  });

  it("«Оновити сайт» — кеш сторінок скидається один раз, смужка зникає", async () => {
    const r = await press();
    expect(r.status).toBe(200);
    expect(r.data.pendingSince).toBeNull();
    expect(cache.revalidatePath).toHaveBeenCalledTimes(1);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect((await get()).data.pendingSince).toBeNull();
  });

  it("нічне оновлення: без змін — нічого не робить; зі змінами — один раз, у фоні", async () => {
    expect((await nightly()).data).toEqual({ ok: true, published: false });
    expect(purges()).toBe(0);

    await patchProduct({ price: 4323 });
    await catalogChanged("background");
    expect((await nightly()).data).toEqual({ ok: true, published: true });
    // У фоні: лише позначка «застаріло», без примусової перебудови всіх сторінок
    expect(cache.revalidateTag).toHaveBeenCalledTimes(1);
    expect(cache.revalidateTag).toHaveBeenCalledWith("catalog", "max");
    expect(cache.revalidatePath).not.toHaveBeenCalled();
    expect((await get()).data.pendingSince).toBeNull();
  });
});

describe("режим «одразу»", () => {
  it("перемикання показує все, що чекало; далі кожна зміна скидає кеш одразу", async () => {
    await patchProduct({ price: 4324 });
    expect(purges()).toBe(0);
    const r = await setMode("auto");
    expect(r.data).toEqual({ mode: "auto", pendingSince: null });
    expect(cache.revalidatePath).toHaveBeenCalledTimes(1);
    expect(await dbQuery("select 1 from site_settings where key = 'catalog_pending_since'")).toHaveLength(0);

    await patchProduct({ price: 4325 });
    expect(cache.revalidatePath).toHaveBeenCalledTimes(2);
    expect((await get()).data).toEqual({ mode: "auto", pendingSince: null });
  });
});
