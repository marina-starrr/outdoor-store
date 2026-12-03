import { beforeAll, describe, expect, it } from "vitest";
import * as register from "../../app/api/auth/register/route";
import * as settings from "../../app/api/admin/site-settings/route";
import { HOME_HERO_KEY, loadSetting } from "../../app/lib/server/site-settings";
import { call, markEmailVerified, sessionCookie, uniqueEmail } from "./helpers";

/* Фонове фото головної: адмінка → «Головна сторінка» */

const ADMIN_EMAIL = "site-settings-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN_EMAIL;

let admin = "";
let customer = "";

const get = (cookie = admin) => call(settings.GET as never, { method: "GET", cookie });
const put = (body: unknown, cookie = admin) => call(settings.PUT as never, { method: "PUT", body, cookie });

beforeAll(async () => {
  admin = sessionCookie((await call(register.POST, { body: { firstName: "Власник", email: ADMIN_EMAIL, phone: "", password: "camping2026" } })).res);
  await markEmailVerified(ADMIN_EMAIL);
  customer = sessionCookie((await call(register.POST, { body: { firstName: "Покупець", email: uniqueEmail(), phone: "", password: "camping2026" } })).res);
});

describe("фонове фото головної", () => {
  it("лише адміністратор", async () => {
    expect((await get(customer)).status).toBe(403);
    expect((await put({ heroImage: "/api/uploads/x-1600.webp" }, customer)).status).toBe(403);
    expect((await get("")).status).toBe(401);
  });

  it("спочатку — стандартне фото; міграція є", async () => {
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.data).toEqual({ heroImage: null, migrated: true });
  });

  it("зберігає завантажене фото, замінює й повертає стандартне", async () => {
    const first = "/api/uploads/abc-1600.webp";
    expect((await put({ heroImage: first })).data).toEqual({ heroImage: first });
    expect(await loadSetting(HOME_HERO_KEY)).toBe(first);

    const second = "https://example.supabase.co/storage/v1/object/public/product-photos/def-1600.webp";
    await put({ heroImage: second });
    expect((await get()).data.heroImage).toBe(second);

    expect((await put({ heroImage: null })).status).toBe(200);
    expect(await loadSetting(HOME_HERO_KEY)).toBeNull();
  });

  it("відхиляє чужі й небезпечні адреси", async () => {
    for (const heroImage of ["javascript:alert(1)", "http://insecure.example/x.jpg", "/etc/passwd", "/api/uploads/../x", 42]) {
      const r = await put({ heroImage });
      expect(r.status, String(heroImage)).toBe(400);
    }
    expect(await loadSetting(HOME_HERO_KEY)).toBeNull();
  });
});
