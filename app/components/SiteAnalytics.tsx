"use client";

import { useEffect } from "react";

/*
 * Статистика відвідувань — Cloudflare Web Analytics (безкоштовно, без cookie й без
 * персональних даних, тому банер згоди не потрібен). Дані: dash.cloudflare.com →
 * Web analytics → www.familycamping.pp.ua.
 * - Лише на справжньому домені: локально, у тестах і на адресі *.netlify.app нічого не надсилає.
 * - Адмін-панель, відкрита напряму, не рахується (інакше власниця бачила б у статистиці переважно себе).
 *   Переходи сайтом скрипт рахує сам (зокрема й в адмінку) — у Cloudflare їх видно за адресою /admin.
 * Адресу читаємо в браузері (window.location), а не через usePathname: так компонент не робить
 * спільний макет динамічним і не змінює, як Next віддає сторінки.
 * Токен публічний: він є в коді кожної сторінки й працює лише для цього домену.
 */
const HOST = "www.familycamping.pp.ua";
const TOKEN = "c536dd0c47434f5f89aa11fa191675c6";
const SRC = "https://static.cloudflareinsights.com/beacon.min.js";

export default function SiteAnalytics() {
  useEffect(() => {
    const { hostname, pathname } = window.location;
    if (hostname !== HOST || pathname.startsWith("/admin") || document.querySelector(`script[src="${SRC}"]`)) return;
    const s = document.createElement("script");
    s.defer = true;
    s.src = SRC;
    s.dataset.cfBeacon = JSON.stringify({ token: TOKEN });
    document.body.appendChild(s);
  }, []);

  return null;
}
