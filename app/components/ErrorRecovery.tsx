"use client";

import { useEffect, useState } from "react";

/*
 * Що показати, коли сторінка не відкрилась.
 *
 * Навіщо автоматичне перезавантаження: на Netlify (cacheComponents + їхній кеш) перехід
 * на сторінку, якої ще немає в кеші, іноді отримує лише «каркас» без решти —
 * React падає з помилкою #412 «Connection closed», і Next.js показував
 * «This page couldn't load». Повне відкриття тієї ж адреси працює, тож один раз
 * перезавантажуємо сторінку самі. Якщо помилка повторилась на тій самій адресі
 * за 30 с — показуємо повідомлення з кнопками (без нескінченних перезавантажень).
 */

const KEY = "fc-error-reload";
const WINDOW_MS = 30_000;

/** true — щойно запустили перезавантаження (показувати нічого не треба) */
function reloadOnce(): boolean {
  try {
    const url = window.location.href;
    const last = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { url: string; at: number } | null;
    if (last && last.url === url && Date.now() - last.at < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, JSON.stringify({ url, at: Date.now() }));
  } catch {
    return false; // без sessionStorage не ризикуємо зациклитись
  }
  window.location.reload();
  return true;
}

export default function ErrorRecovery({ error }: { error: Error & { digest?: string } }) {
  const [reloading, setReloading] = useState(true);

  useEffect(() => {
    console.error(error);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- рішення можливе лише в браузері
    if (!reloadOnce()) setReloading(false);
  }, [error]);

  if (reloading) return <div style={{ minHeight: "60vh" }} aria-busy="true" />;

  return (
    <div
      role="alert"
      style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: "32px 16px", fontFamily: "var(--font-manrope), system-ui, sans-serif" }}
    >
      <div style={{ maxWidth: 420, textAlign: "center", color: "#082c45" }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 8px" }}>Сторінка не відкрилась</h1>
        <p style={{ margin: "0 0 20px", color: "#4a6577" }}>
          Спробуйте оновити її або поверніться назад. Якщо не допоможе — зателефонуйте нам, ми допоможемо оформити замовлення.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ border: 0, borderRadius: 999, padding: "12px 22px", background: "#ffd51f", color: "#082c45", fontWeight: 800, cursor: "pointer" }}
          >
            Оновити сторінку
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            style={{ border: "1px solid #c9d6de", borderRadius: 999, padding: "12px 22px", background: "#fff", color: "#082c45", fontWeight: 700, cursor: "pointer" }}
          >
            Назад
          </button>
        </div>
        {/* Звичайне посилання (повне відкриття), а не перехід Next — він щойно й не вдався */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- навмисно повне відкриття */}
        <a href="/" style={{ display: "inline-block", marginTop: 16, color: "#0a7fc2", fontWeight: 700 }}>
          На головну
        </a>
      </div>
    </div>
  );
}
