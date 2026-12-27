"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "../Auth";
import AuthForms from "../AuthForms";
import Icon, { type IconName } from "../Icon";
import { BrandLogo } from "../SiteHeader";
import { useResendVerification } from "../useResendVerification";
import { ADMIN_SAVED_EVENT, PUBLISH_API, PUBLISH_STATE_EVENT, adminFetch, shortDate, useAdminData } from "./api";

export type AdminSummary = {
  orders: { total: number; byStatus: Record<string, number> };
  revenue: { total: number; last30: number; count30: number };
  products: { total: number; visible: number; outOfStock: number; lowStock: { id: string; name: string; stock: number; category: string }[] };
  messages: { unread: number; total: number };
  /** Розмов у чаті з непрочитаними повідомленнями покупців */
  chats: { waiting: number };
  reviews: { pending: number };
  customers: number;
};

const nav: {
  href: string;
  label: string;
  icon: IconName;
  badge?: (s: AdminSummary) => number;
  /** Показувати пункт лише за умови (напр. архів, поки в ньому щось є) */
  show?: (s: AdminSummary) => boolean;
}[] = [
  { href: "/admin", label: "Огляд", icon: "compare" },
  { href: "/admin/products", label: "Товари", icon: "tent", badge: (s) => s.products.outOfStock },
  { href: "/admin/categories", label: "Категорії", icon: "backpack" },
  { href: "/admin/home", label: "Головна сторінка", icon: "star" },
  { href: "/admin/promo", label: "Смужка й акції", icon: "bell" },
  { href: "/admin/suppliers", label: "Постачальники", icon: "truck" },
  { href: "/admin/orders", label: "Замовлення", icon: "package", badge: (s) => s.orders.byStatus.new ?? 0 },
  { href: "/admin/chats", label: "Чат", icon: "chat", badge: (s) => s.chats?.waiting ?? 0 },
  // Архів звернень з колишньої форми «Контакти» — показується, лише поки в ньому щось є
  { href: "/admin/messages", label: "Звернення", icon: "mail", badge: (s) => s.messages.unread, show: (s) => s.messages.total > 0 },
  { href: "/admin/reviews", label: "Відгуки", icon: "star", badge: (s) => s.reviews.pending },
  { href: "/admin/team", label: "Адміністратори", icon: "shield" },
];

/**
 * Каркас адмін-панелі. Доступ: власник (ADMIN_EMAILS) і додані ним адміністратори з підтвердженим email.
 * Перевірка також виконується на сервері в кожному запиті до /api/admin/*.
 */
export default function AdminShell({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();

  if (status === "loading") {
    return <div className="min-h-screen bg-[#f3f6f9]" aria-label="Завантаження" />;
  }
  if (!user) {
    return (
      <Centered>
        <h1 className="text-2xl font-extrabold tracking-[-0.03em]">Вхід до адмін-панелі</h1>
        <p className="mb-6 mt-1 text-sm text-[#527083]">Увійдіть з акаунтом адміністратора.</p>
        <AuthForms onSuccess={() => undefined} initialMode="login" />
      </Centered>
    );
  }
  if (user.adminPending) {
    return (
      <Centered>
        <ConfirmAdminEmail email={user.email} />
      </Centered>
    );
  }
  if (!user.isAdmin) {
    return (
      <Centered>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fdecec] text-[#c53035]">
          <Icon name="lock" className="h-8 w-8" />
        </span>
        <h1 className="mt-5 text-center text-2xl font-extrabold tracking-[-0.03em]">Немає доступу</h1>
        <p className="mt-2 text-center text-sm text-[#527083]">
          Акаунт {user.email} не має прав адміністратора.
        </p>
        <Link href="/" className="mt-6 block rounded-full bg-[#ffd51f] py-3 text-center text-sm font-extrabold transition hover:bg-[#ffe044]">
          На головну
        </Link>
      </Centered>
    );
  }
  return (
    <AdminFrame pathname={pathname} userName={user.firstName} onLogout={logout} title={title} actions={actions}>
      {children}
    </AdminFrame>
  );
}

function AdminFrame({
  pathname,
  userName,
  onLogout,
  title,
  actions,
  children,
}: {
  pathname: string;
  userName: string;
  onLogout: () => void;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { data: summary } = useAdminData<AdminSummary>(`/api/admin/summary?p=${encodeURIComponent(pathname)}`);
  return (
    <div className="min-h-screen bg-[#f3f6f9] text-[#082c45]">
      <header className="sticky top-0 z-40 bg-[#082c45] text-white">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-5 py-3 lg:px-8">
          <Link href="/admin" className="flex items-center gap-3">
            <BrandLogo />
            <span className="leading-tight">
              <span className="block text-[15px] font-extrabold">family camping</span>
              <span className="block text-xs font-bold text-[#ffd51f]">Адмін-панель</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link href="/" target="_blank" className="hidden items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-bold transition hover:bg-white/20 sm:inline-flex">
              На сайт <Icon name="arrow" className="h-4 w-4 -rotate-45" />
            </Link>
            <span className="hidden text-sm text-white/70 md:inline">{userName}</span>
            <button onClick={onLogout} aria-label="Вийти" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 transition hover:bg-white/20">
              <Icon name="logout" className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 px-5 py-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:px-8">
        <nav aria-label="Розділи адмін-панелі" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ul className="flex gap-1.5 overflow-x-auto rounded-[20px] bg-white p-2 shadow-[0_10px_30px_rgba(79,93,101,.08)] lg:grid">
            {nav.filter((item) => !item.show || (summary ? item.show(summary) : false) || pathname.startsWith(item.href)).map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              const badge = summary && item.badge ? item.badge(summary) : 0;
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-[14px] px-3.5 py-2.5 text-sm font-bold transition ${
                      active ? "bg-[#082c45] text-white" : "text-[#264e65] hover:bg-[#eef6fb]"
                    }`}
                  >
                    <Icon name={item.icon} className={`h-5 w-5 ${active ? "text-[#ffd51f]" : "text-[#067eb7]"}`} />
                    {item.label}
                    {badge > 0 && (
                      <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-[#ffd51f] px-1.5 text-xs font-black text-[#082c45]">
                        {badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <main className="min-w-0">
          <PublishBar />
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[clamp(1.6rem,3vw,2.2rem)] font-extrabold tracking-[-0.04em]">{title}</h1>
            {actions}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export type PublishState = { mode: "manual" | "auto"; pendingSince: string | null };

/**
 * «На сайті ще не видно змін» + кнопка «Оновити сайт» (режим «кнопкою», див.
 * lib/server/catalog-publish.ts). Стан перечитується після кожного збереження в адмінці
 * (подія ADMIN_SAVED_EVENT) і при поверненні на вкладку — без постійних запитів
 */
function PublishBar() {
  const { data, setData, reload } = useAdminData<PublishState>(PUBLISH_API);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState("");

  useEffect(() => {
    const onSaved = () => {
      setDone(false);
      reload();
    };
    const onVisible = () => document.visibilityState === "visible" && reload();
    window.addEventListener(ADMIN_SAVED_EVENT, onSaved);
    window.addEventListener(PUBLISH_STATE_EVENT, reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(ADMIN_SAVED_EVENT, onSaved);
      window.removeEventListener(PUBLISH_STATE_EVENT, reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  const publish = async () => {
    setBusy(true);
    setFailed("");
    try {
      setData(await adminFetch<PublishState>(PUBLISH_API, { method: "POST" }));
      setDone(true);
    } catch (e) {
      setFailed((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done && !data?.pendingSince) {
    return (
      <p role="status" className="mb-5 rounded-[18px] bg-[#e7f6ec] px-4 py-3 text-sm font-bold text-[#1f7a45]">
        Сайт оновлено — покупці вже бачать усі зміни.
      </p>
    );
  }
  if (!data?.pendingSince) return null;
  return (
    <section
      aria-label="Оновлення сайту"
      className="mb-5 flex flex-col gap-3 rounded-[18px] border-2 border-[#ffd51f] bg-[#fff7d6] px-4 py-3 sm:flex-row sm:items-center"
    >
      <p className="text-sm text-[#5c4a00]">
        <b className="block text-[#082c45]">На сайті ще не видно змін (з {shortDate(data.pendingSince)})</b>
        Покупці побачать їх після натискання «Оновити сайт» або вночі — сайт оновиться сам.
        {failed && <span className="mt-1 block font-bold text-[#c53035]">{failed}</span>}
      </p>
      <button
        type="button"
        onClick={publish}
        disabled={busy}
        className="shrink-0 rounded-full bg-[#082c45] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#0d3d5e] disabled:opacity-60 sm:ml-auto"
      >
        {busy ? "Оновлюємо…" : "Оновити сайт"}
      </button>
    </section>
  );
}

/** Адреса є в ADMIN_EMAILS, але ще не підтверджена — без цього доступу немає */
function ConfirmAdminEmail({ email }: { email: string }) {
  const { state, message, resend } = useResendVerification();

  return (
    <>
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff4c2] text-[#8a6100]">
        <Icon name="mail" className="h-8 w-8" />
      </span>
      <h1 className="mt-5 text-center text-2xl font-extrabold tracking-[-0.03em]">Підтвердіть email</h1>
      <p className="mt-2 text-center text-sm text-[#527083]">
        Адмін-панель відкриється після підтвердження адреси <b className="text-[#082c45]">{email}</b> — так ніхто інший не
        зможе отримати доступ, зареєструвавшись з вашою адресою. Натисніть кнопку нижче — надішлемо лист із посиланням.
      </p>
      <button
        type="button"
        onClick={resend}
        disabled={state === "pending" || state === "sent"}
        className="mt-6 block w-full rounded-full bg-[#ffd51f] py-3 text-center text-sm font-extrabold transition hover:bg-[#ffe044] disabled:opacity-60"
      >
        {state === "sent" ? "Лист надіслано" : "Надіслати лист ще раз"}
      </button>
      <div role="status" className="mt-3 text-center text-sm">
        {state === "sent" && <p className="text-[#1f7a45]">Перевірте пошту (і папку «Спам»).</p>}
        {state === "error" && <p className="text-[#c53035]">{message}</p>}
        {state === "no-mail" && (
          <p className="text-left text-[#527083]">
            Надсилання пошти ще не налаштоване (SMTP_USER і SMTP_PASS у Netlify). Підтвердьте адресу на сервері командою:
            <code className="mt-2 block rounded-xl bg-[#f3f6f9] px-3 py-2 font-mono text-xs text-[#082c45]">yarn admin:verify {email}</code>
          </p>
        )}
      </div>
    </>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f3f6f9] px-5 py-10 text-[#082c45]">
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 shadow-[0_18px_52px_rgba(79,93,101,.12)]">
        <div className="mb-6 flex items-center gap-3">
          <BrandLogo />
          <span className="text-sm font-extrabold">family camping · адмін</span>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Картка-контейнер у стилі сайту */
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[22px] bg-white p-5 shadow-[0_10px_30px_rgba(79,93,101,.08)] sm:p-6 ${className}`}>{children}</section>;
}

/**
 * Чому кнопки «Завантажити фото» немає. local — адмінку відкрито на комп'ютері
 * (локальний запуск із живою базою): там завантаження вимкнене навмисно, а на сайті працює
 */
export function UploadsOffNote({ local, after, className = "" }: { local: boolean; after?: string; className?: string }) {
  return (
    <p className={`rounded-xl bg-[#fff7d6] px-3 py-2 text-xs text-[#6b5800] ${className}`}>
      {local
        ? "Адмінку відкрито на цьому комп'ютері, а не на сайті: тут завантаження фото вимкнене, щоб у живу базу не потрапили файли, яких на сайті немає. Завантажуйте фото в адмінці на сайті — там воно працює."
        : "Завантаження фото не налаштоване на сайті: потрібні ключі Supabase (SUPABASE_URL і SUPABASE_SECRET_KEY) у Netlify."}
      {after && ` ${after}`}
    </p>
  );
}

/** Повідомлення про помилку завантаження з кнопкою повтору */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Panel className="text-center">
      <p className="font-bold text-[#c53035]">{message}</p>
      <button onClick={onRetry} className="mt-3 text-sm font-extrabold text-[#098fd0] hover:underline">
        Спробувати ще раз
      </button>
    </Panel>
  );
}
