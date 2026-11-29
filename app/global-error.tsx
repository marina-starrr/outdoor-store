"use client";

import ErrorRecovery from "./components/ErrorRecovery";

/**
 * Помилка всього застосунку (зокрема #412 «Connection closed» під час переходу на Netlify) —
 * замість англійського «This page couldn't load» сторінка один раз перезавантажується сама.
 * Замінює кореневий layout, тож потрібні власні <html> і <body>
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="uk">
      <body style={{ margin: 0, background: "#f7fafc" }}>
        <title>Сторінка не відкрилась — Family Camping</title>
        <ErrorRecovery error={error} />
      </body>
    </html>
  );
}
