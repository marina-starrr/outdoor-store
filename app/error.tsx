"use client";

import ErrorRecovery from "./components/ErrorRecovery";

/** Помилка всередині сторінки: шапка й футер лишаються, замість вмісту — відновлення (див. ErrorRecovery) */
export default function Error({ error }: { error: Error & { digest?: string } }) {
  return <ErrorRecovery error={error} />;
}
