import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Boom from "./Boom";

/**
 * ЛИШЕ ДЛЯ НАСКРІЗНИХ ТЕСТІВ: сторінка, що падає в браузері, — перевірка відновлення
 * після помилки (app/error.tsx, components/ErrorRecovery.tsx). Працює лише з FC_E2E=1
 * (сервер тестів); на сайті — 404 і закрита від пошукових роботів.
 */
export const metadata = { robots: { index: false, follow: false } };

export default function TestErrorPage() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  await connection(); // змінна оточення — на запит, не під час збірки
  if (process.env.FC_E2E !== "1") notFound();
  return <Boom />;
}
