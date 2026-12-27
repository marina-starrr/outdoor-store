import { beforeAll, describe, expect, it } from "vitest";
import * as promo from "../../app/api/admin/promo/route";
import * as register from "../../app/api/auth/register/route";
import { DEFAULT_PROMO } from "../../app/lib/promo";
import { loadPromo } from "../../app/lib/server/site-settings";
import { call, dbQuery, markEmailVerified, sessionCookie, uniqueEmail } from "./helpers";

/* Адмінка → «Смужка й акції»: напис над сайтом і умови безкоштовної доставки */

const ADMIN_EMAIL = "promo-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN_EMAIL;

let admin = "";
let customer = "";

const get = (cookie = admin) => call(promo.GET as never, { method: "GET", cookie });
const put = (body: unknown, cookie = admin) => call(promo.PUT as never, { method: "PUT", body, cookie });

const settings = {
  topBar: {
    color: "#7c3aed",
    fallback: "Доставка по всій Україні",
    messages: [
      { bold: "НОВИНКИ!", text: "Намети 2027 уже в каталозі", link: "/catalog/tents", start: "2027-01-05", end: "2027-01-31" },
      { bold: "", text: "Відправка сьогодні при замовленні до 14:00", link: "", start: "", end: "" },
    ],
  },
  freeShipping: { enabled: true, from: 4000, start: "2027-01-05", end: "2027-01-20" },
};

beforeAll(async () => {
  admin = sessionCookie((await call(register.POST, { body: { firstName: "Власник", email: ADMIN_EMAIL, phone: "", password: "camping2026" } })).res);
  await markEmailVerified(ADMIN_EMAIL);
  customer = sessionCookie((await call(register.POST, { body: { firstName: "Покупець", email: uniqueEmail(), phone: "", password: "camping2026" } })).res);
});

describe("смужка й акції: адмінка", () => {
  it("лише адміністратор", async () => {
    expect((await get("")).status).toBe(401);
    expect((await get(customer)).status).toBe(403);
    expect((await put(settings, customer)).status).toBe(403);
  });

  it("до першого збереження — як було (акція до 03.01, звичайний напис)", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.data).toEqual(DEFAULT_PROMO);
  });

  it("зберігає написи, колір, посилання й умови акції", async () => {
    const r = await put(settings);
    expect(r.status).toBe(200);
    expect(r.data).toEqual(settings);
    expect((await get()).data).toEqual(settings);
    expect(await loadPromo()).toEqual(settings);
  });

  it("помилки форми — 400 з полями, нічого не змінюється", async () => {
    const bad = {
      ...settings,
      topBar: { ...settings.topBar, messages: [{ bold: "", text: "Клік", link: "javascript:alert(1)", start: "", end: "" }] },
      freeShipping: { ...settings.freeShipping, from: -5 },
    };
    const r = await put(bad);
    expect(r.status).toBe(400);
    expect(r.data.errors).toEqual({
      "topBar.messages.0.link": expect.any(String),
      "freeShipping.from": expect.any(String),
    });
    expect(await loadPromo()).toEqual(settings);
  });

  it("зіпсоване в базі не ламає сайт — значення за замовчуванням", async () => {
    await dbQuery("update site_settings set value = '{зіпсовано' where key = 'top_bar'");
    expect((await loadPromo()).topBar).toEqual(DEFAULT_PROMO.topBar);
  });
});
