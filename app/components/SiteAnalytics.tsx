"use client";

import { useEffect } from "react";

/*
 * Статистика відвідувань, обидві без cookie (банер згоди не потрібен):
 * - Cloudflare Web Analytics — заходи й швидкість: dash.cloudflare.com → Web analytics;
 * - Umami Cloud — унікальні люди за день (Visitors): cloud.umami.is. Адреси йдуть без
 *   параметрів (data-exclude-search): у листах є /reset-password?token=…, токен не має вийти назовні.
 *
 * - Лише на справжньому домені: локально, у тестах і на адресі *.netlify.app нічого не надсилає.
 * - Адмін-панель, відкрита напряму, не рахується (інакше власниця бачила б у статистиці переважно себе).
 *   Переходи сайтом скрипт рахує сам (зокрема й в адмінку) — у Cloudflare їх видно за адресою /admin,
 *   а для Umami їх відкидає umamiBeforeSend.
 * Адресу читаємо в браузері (window.location), а не через usePathname: так компонент не робить
 * спільний макет динамічним і не змінює, як Next віддає сторінки.
 * Токен і website-id публічні: вони є в коді кожної сторінки й працюють лише для цього домену.
 */
const HOST = "www.familycamping.pp.ua";
/** Справжній домен — лише на ньому працює статистика */
export const ANALYTICS_HOST = HOST;
const TOKEN = "c536dd0c47434f5f89aa11fa191675c6";
const SRC = "https://static.cloudflareinsights.com/beacon.min.js";
const UMAMI_ID = "ddd71912-a2c9-445f-95a2-e27311520464";
const UMAMI_SRC = "https://cloud.umami.is/script.js";

/**
 * Позначка «не рахувати цей пристрій» (адмінка → «Огляд» → «Статистика відвідувань»).
 * Ключ — той самий, що перевіряє сам скрипт Umami (документований спосіб не рахувати себе);
 * ми перевіряємо його й тут — на випадок, якщо скрипт колись змінить поведінку
 */
export const UMAMI_IGNORE_KEY = "umami.disabled";

export function deviceIgnored() {
  try {
    return localStorage.getItem(UMAMI_IGNORE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setDeviceIgnored(ignored: boolean) {
  try {
    if (ignored) localStorage.setItem(UMAMI_IGNORE_KEY, "1");
    else localStorage.removeItem(UMAMI_IGNORE_KEY);
  } catch {
    /* приватний режим без сховища — нічого не зробити */
  }
}

/** Umami викликає її перед кожним надсиланням; null — не надсилати */
function umamiBeforeSend(_type: string, payload: { url?: string }) {
  const { pathname } = new URL(payload.url ?? "/", window.location.href);
  return pathname.startsWith("/admin") || deviceIgnored() ? null : payload;
}

function addScript(src: string, data: Record<string, string>) {
  const s = document.createElement("script");
  s.defer = true;
  s.src = src;
  Object.assign(s.dataset, data);
  document.body.appendChild(s);
}

export default function SiteAnalytics() {
  useEffect(() => {
    const { hostname, pathname } = window.location;
    if (hostname !== HOST || pathname.startsWith("/admin") || document.querySelector(`script[src="${SRC}"]`)) return;
    addScript(SRC, { cfBeacon: JSON.stringify({ token: TOKEN }) });
    // Пристрій власниці чи адміністратора — у статистиці людей (Umami) його немає
    if (deviceIgnored()) return;
    Object.assign(window, { umamiBeforeSend });
    addScript(UMAMI_SRC, {
      websiteId: UMAMI_ID,
      excludeSearch: "true",
      excludeHash: "true",
      beforeSend: "umamiBeforeSend",
    });
  }, []);

  return null;
}
