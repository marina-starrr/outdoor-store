import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as adminShell from "../../app/components/admin/AdminShell";
import { uploadsEnabled } from "../../app/lib/server/photo-storage";

/*
 * Де зберігаються файли (фото, сертифікати, знімок каталогу).
 * Локальний запуск із живою базою без ключа сховища не повинен записувати
 * в живу базу адреси файлів з диска цього комп'ютера (2026-11-29 так зламався знімок каталогу).
 * Тест лише перемикає змінні оточення — до бази не звертається.
 */

const KEYS = ["FC_DATA_DIR", "POSTGRES_URL", "DATABASE_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_URL"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

function env(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, values);
}

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("сховище файлів", () => {
  it("локальна розробка без живої бази — файли на диску", () => {
    env({});
    expect(uploadsEnabled()).toBe(true);
  });

  it("жива база без ключа сховища — завантаження вимкнене (не пише локальні адреси в живу базу)", () => {
    env({ POSTGRES_URL: "postgres://user:pass@db.example:6543/postgres" });
    expect(uploadsEnabled()).toBe(false);
  });

  it("підказка в адмінці: на комп'ютері — «відкрито не на сайті», на Netlify — «додайте ключі»", () => {
    const { UploadsOffNote } = adminShell;
    const text = (local: boolean) => renderToStaticMarkup(createElement(UploadsOffNote, { local }));
    expect(text(true)).toContain("Адмінку відкрито на цьому комп"); // апостроф у HTML — &#x27;
    expect(text(true)).not.toContain("Netlify");
    expect(text(false)).toContain("ключі Supabase");
  });

  it("жива база з ключем сховища — Supabase", () => {
    env({ POSTGRES_URL: "postgres://user:pass@db.example:6543/postgres", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "k" });
    expect(uploadsEnabled()).toBe(true);
  });

  it("тести (FC_DATA_DIR) — завжди на диску тестової теки", () => {
    env({ FC_DATA_DIR: saved.FC_DATA_DIR ?? "tmp", POSTGRES_URL: "postgres://user:pass@db.example:6543/postgres" });
    expect(uploadsEnabled()).toBe(true);
  });
});
