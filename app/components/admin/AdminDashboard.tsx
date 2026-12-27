"use client";

import Link from "next/link";
import { useState } from "react";
import Icon, { type IconName } from "../Icon";
import { categoryBySlug, formatPrice } from "../catalog-data";
import { orderStatusInfo, statusLabel, type OrderStatusId } from "../../lib/order-status";
import AdminShell, { LoadError, Panel, type AdminSummary, type PublishState } from "./AdminShell";
import { PUBLISH_API, PUBLISH_STATE_EVENT, adminFetch, shortDate, useAdminData } from "./api";
import type { AdminOrder } from "./AdminOrders";
import { ANALYTICS_HOST, deviceIgnored, setDeviceIgnored } from "../SiteAnalytics";

export default function AdminDashboard() {
  return (
    <AdminShell title="Огляд">
      <Dashboard />
    </AdminShell>
  );
}

function Dashboard() {
  const summary = useAdminData<AdminSummary>("/api/admin/summary");
  const orders = useAdminData<{ orders: AdminOrder[] }>("/api/admin/orders");
  const [restocking, setRestocking] = useState<string | null>(null);

  if (summary.error) return <LoadError message={summary.error} onRetry={summary.reload} />;
  const s = summary.data;

  const restock = async (id: string, current: number) => {
    setRestocking(id);
    try {
      await adminFetch(`/api/admin/products/${id}`, { method: "PATCH", body: { stock: current + 10 } });
      summary.reload();
    } finally {
      setRestocking(null);
    }
  };

  const stats: { icon: IconName; label: string; value: string; note: string; href: string; accent?: boolean }[] = s
    ? [
        { icon: "package", label: "Нові замовлення", value: String(s.orders.byStatus.new ?? 0), note: `усього ${s.orders.total}`, href: "/admin/orders?status=new", accent: (s.orders.byStatus.new ?? 0) > 0 },
        { icon: "card", label: "Виручка за 30 днів", value: formatPrice(s.revenue.last30), note: `${s.revenue.count30} замовлень`, href: "/admin/orders" },
        { icon: "tent", label: "Товари на сайті", value: String(s.products.visible), note: `${s.products.outOfStock} немає в наявності`, href: "/admin/products" },
        { icon: "chat", label: "Нові звернення", value: String(s.messages.unread), note: `покупців: ${s.customers}`, href: "/admin/messages", accent: s.messages.unread > 0 },
      ]
    : [];

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {s
          ? stats.map((st) => (
              <Link
                key={st.label}
                href={st.href}
                className={`group rounded-[22px] p-5 shadow-[0_10px_30px_rgba(79,93,101,.08)] transition hover:-translate-y-0.5 ${st.accent ? "bg-[#ffd51f]" : "bg-white"}`}
              >
                <span className={`grid h-11 w-11 place-items-center rounded-2xl ${st.accent ? "bg-white text-[#082c45]" : "bg-[#eef6fb] text-[#067eb7]"}`}>
                  <Icon name={st.icon} className="h-5 w-5" />
                </span>
                <span className="mt-4 block text-sm font-bold text-[#527083] group-hover:text-[#082c45]">{st.label}</span>
                <span className="mt-1 block text-3xl font-black tracking-[-0.03em]" data-testid={`stat-${st.label}`}>{st.value}</span>
                <span className="mt-1 block text-xs text-[#527083]">{st.note}</span>
              </Link>
            ))
          : Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[158px] animate-pulse rounded-[22px] bg-white" />)}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">Закінчуються на складі</h2>
            <Link href="/admin/products?stock=low" className="text-sm font-bold text-[#098fd0] hover:underline">Усі</Link>
          </div>
          {s && s.products.lowStock.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 rounded-2xl bg-[#e7f7ee] px-4 py-3 text-sm font-semibold text-[#1f9d55]">
              <Icon name="shield" className="h-5 w-5" /> Усіх товарів достатньо
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#e3edf3]">
              {s?.products.lowStock.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <Link href={`/admin/products?edit=${p.id}`} className="line-clamp-1 text-sm font-bold hover:text-[#098fd0]">{p.name}</Link>
                    <span className="text-xs text-[#527083]">{categoryBySlug[p.category as keyof typeof categoryBySlug]?.name}</span>
                  </span>
                  <span className="rounded-full bg-[#fff4c2] px-2.5 py-1 text-xs font-black text-[#8a6100]">{p.stock} шт.</span>
                  <button
                    onClick={() => restock(p.id, p.stock)}
                    disabled={restocking === p.id}
                    className="rounded-full bg-[#eef6fb] px-3 py-1.5 text-xs font-extrabold text-[#067eb7] transition hover:bg-[#dff4ff] disabled:opacity-50"
                  >
                    +10 шт.
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">Останні замовлення</h2>
            <Link href="/admin/orders" className="text-sm font-bold text-[#098fd0] hover:underline">Усі замовлення</Link>
          </div>
          {orders.data && orders.data.orders.length === 0 ? (
            <p className="mt-4 text-sm text-[#527083]">Замовлень поки немає.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#e3edf3]">
              {orders.data?.orders.slice(0, 6).map((o) => (
                <li key={o.number} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                  <Link href={`/admin/orders?q=${o.number}`} className="font-extrabold hover:text-[#098fd0]">{o.number}</Link>
                  <span className="text-[#527083]">{shortDate(o.createdAt)}</span>
                  <span className="min-w-0 flex-1 truncate">{o.contact.firstName} {o.contact.lastName}</span>
                  <b>{formatPrice(o.total)}</b>
                  <StatusPill status={o.status} payment={o.payment} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <PublishModePanel />
      <DeviceStatsPanel />
      <MailCheck />
    </div>
  );
}

const publishModes: { mode: PublishState["mode"]; label: string; note: string }[] = [
  {
    mode: "manual",
    label: "Кнопкою «Оновити сайт» (економно)",
    note: "Зміни одразу в базі, в адмінці й при оформленні замовлення, а сторінки сайту оновлюються один раз — коли натиснете кнопку або вночі самі. Скільки б змін ви не зробили, хостинг перебудовує сайт один раз.",
  },
  {
    mode: "auto",
    label: "Одразу після кожної зміни",
    note: "Кожне збереження, замовлення чи оновлення постачальника перебудовує весь сайт — так кредити Netlify закінчуються найшвидше.",
  },
];

/**
 * «Не рахувати цей пристрій» у статистиці людей (Umami): позначка в цьому браузері
 * (SiteAnalytics.tsx). Сховище браузера окреме для кожної адреси сайту — тож позначка
 * діє лише там, де відкрито адмінку (на справжньому домені)
 */
function DeviceStatsPanel() {
  const [ignored, setIgnored] = useState(deviceIgnored);
  const onRealSite = typeof window !== "undefined" && window.location.hostname === ANALYTICS_HOST;
  return (
    <Panel>
      <h2 className="text-lg font-extrabold">Статистика відвідувань</h2>
      <p className="mt-1 text-sm text-[#527083]">
        Щоб ваші власні заходи на сайт не потрапляли в число відвідувачів (Umami), позначте кожен свій телефон і комп&apos;ютер:
        відкрийте на ньому адмінку й увімкніть перемикач. Адмін-панель не рахується ніколи.
      </p>
      <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm font-bold">
        <input
          type="checkbox"
          className="h-5 w-5 accent-[#098fd0]"
          checked={ignored}
          onChange={(e) => {
            setDeviceIgnored(e.target.checked);
            setIgnored(e.target.checked);
          }}
        />
        Не рахувати цей пристрій
      </label>
      <p role="status" className="mt-2 text-xs text-[#527083]">
        {ignored ? "Цей пристрій у статистиці не враховується." : "Цей пристрій зараз рахується як відвідувач."}
        {!onRealSite && ` Позначка діє лише в адмінці на ${ANALYTICS_HOST} — відкрийте її там.`}
        {" "}Якщо очистити дані браузера (історію, файли сайту), позначку треба поставити знову.
      </p>
    </Panel>
  );
}

/** Режим оновлення сайту після змін (lib/server/catalog-publish.ts) */
function PublishModePanel() {
  const { data, setData, error } = useAdminData<PublishState>(PUBLISH_API);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const choose = async (mode: PublishState["mode"]) => {
    if (!data || mode === data.mode) return;
    const before = data;
    // Перемикач рухається одразу; не вдалося зберегти — повертається назад
    setData({ ...data, mode });
    setBusy(true);
    setFailed("");
    try {
      setData(await adminFetch<PublishState>(PUBLISH_API, { method: "PUT", body: { mode } }));
      window.dispatchEvent(new Event(PUBLISH_STATE_EVENT));
    } catch (e) {
      setData(before);
      setFailed((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (error) return null;
  return (
    <Panel>
      <h2 className="text-lg font-extrabold">Оновлення сайту</h2>
      <p className="mt-1 text-sm text-[#527083]">Коли покупці бачать зміни товарів, категорій, відгуків і нові ціни постачальників.</p>
      <fieldset className="mt-4 grid gap-3 md:grid-cols-2" disabled={!data || busy}>
        <legend className="sr-only">Режим оновлення сайту</legend>
        {publishModes.map((m) => (
          <label
            key={m.mode}
            className={`flex cursor-pointer gap-3 rounded-2xl border-2 p-4 transition ${
              data?.mode === m.mode ? "border-[#098fd0] bg-[#eef6fb]" : "border-[#e3edf3] hover:border-[#b9d9ec]"
            }`}
          >
            <input type="radio" name="publish-mode" className="mt-1 h-4 w-4 shrink-0 accent-[#098fd0]" checked={data?.mode === m.mode} onChange={() => choose(m.mode)} />
            <span>
              <b className="block text-sm">{m.label}</b>
              <span className="mt-1 block text-xs text-[#527083]">{m.note}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {failed && <p className="mt-3 text-sm font-bold text-[#c53035]">{failed}</p>}
    </Panel>
  );
}

type MailTestResult = { ok: boolean; error?: string; hint?: string; to?: string; from?: string | null };

/** Перевірка пошти: тестовий лист на адресу адміністратора і причина, якщо не дійшов */
function MailCheck() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MailTestResult | null>(null);
  const check = async () => {
    setBusy(true);
    setResult(null);
    try {
      setResult(await adminFetch<MailTestResult>("/api/admin/mail-test", { method: "POST" }));
    } catch (e) {
      setResult({ ok: false, error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">Листи покупцям</h2>
          <p className="mt-1 text-sm text-[#527083]">Надішліть тестовий лист собі — так видно, чи доходять листи про замовлення.</p>
        </div>
        <button
          onClick={check}
          disabled={busy}
          className="rounded-full bg-[#ffd51f] px-5 py-2.5 text-sm font-extrabold transition hover:bg-[#ffe044] disabled:opacity-60"
        >
          {busy ? "Надсилаємо…" : "Надіслати тестовий лист"}
        </button>
      </div>
      {result && (
        <div
          role="status"
          data-testid="mail-check"
          className={`mt-4 rounded-2xl px-4 py-3 text-sm ${result.ok ? "bg-[#e7f7ee] text-[#1f6b3d]" : "bg-[#fdecec] text-[#8f2428]"}`}
        >
          {result.ok ? (
            <p>
              <b>Лист надіслано</b> на {result.to}
              {result.from ? <> з {result.from}</> : null}. Якщо його немає у «Вхідних» за кілька хвилин — перевірте «Спам».
            </p>
          ) : (
            <>
              <p><b>Лист не надіслано.</b> {result.hint}</p>
              {result.error && <p className="mt-1 break-words font-mono text-xs opacity-80">{result.error}</p>}
            </>
          )}
        </div>
      )}
    </Panel>
  );
}

export function StatusPill({ status, payment }: { status: OrderStatusId; payment?: string }) {
  const info = orderStatusInfo[status];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${info.tone}`}>{statusLabel(status, payment)}</span>;
}
