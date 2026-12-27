"use client";

import { useState, type ReactNode } from "react";
import Icon from "../Icon";
import TopBar from "../TopBar";
import { formatPrice } from "../catalog-data";
import { navLinks } from "../data";
import { Field, inputCls } from "../form-ui";
import {
  MAX_MESSAGES,
  LIMITS,
  formatDay,
  isCustomColor,
  kyivDay,
  textColorOn,
  type PromoSettings,
  type TopBarPreset,
  type TopBarMessage,
} from "../../lib/promo";
import AdminShell, { LoadError, Panel } from "./AdminShell";
import { ApiError, adminFetch, useAdminData } from "./api";

/*
 * «Смужка й акції»: напис над сайтом (кілька написів по черзі, дати показу, колір,
 * посилання) і акція «безкоштовна доставка» (поріг і дати — за ними рахують кошик і
 * оформлення замовлення). Усе зберігається однією кнопкою: кожне збереження
 * перебудовує сайт (кредити Netlify), тож спершу міняємо все, потім зберігаємо.
 */

const COLORS: { id: TopBarPreset; label: string; swatch: string }[] = [
  { id: "auto", label: "Авто: святковий до 31 січня, потім синій", swatch: "linear-gradient(135deg,#a20721 50%,#067eb7 50%)" },
  { id: "red", label: "Червоний святковий", swatch: "#a20721" },
  { id: "blue", label: "Синій", swatch: "#067eb7" },
  { id: "yellow", label: "Жовтий", swatch: "#ffd51f" },
  { id: "green", label: "Зелений", swatch: "#1f7a45" },
];

const LINK_SUGGESTIONS = [...navLinks.map((l) => l.href), "/orders/track", "/favorites"];

const EMPTY_MESSAGE: TopBarMessage = { bold: "", text: "", link: "", start: "", end: "" };

/** «Діє зараз» / «Почнеться 5 січня» / «Закінчився 3 січня» */
function periodStatus(start: string, end: string, today: string, ended = "Закінчився") {
  if (start && today < start) return { tone: "bg-[#eef6fb] text-[#067eb7]", text: `Почнеться ${formatDay(start)}` };
  if (end && today > end) return { tone: "bg-[#f1f3f5] text-[#6b7f8c]", text: `${ended} ${formatDay(end)}` };
  return { tone: "bg-[#e7f7ee] text-[#1f7a45]", text: end ? `Діє зараз, до ${formatDay(end)}` : "Діє зараз" };
}

export default function AdminPromo() {
  return (
    <AdminShell title="Смужка й акції">
      <PromoView />
    </AdminShell>
  );
}

function PromoView() {
  const { data, error, reload } = useAdminData<PromoSettings>("/api/admin/promo");
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data)
    return (
      <Panel>
        <p className="text-sm text-[#527083]">Завантаження…</p>
      </Panel>
    );
  return <PromoForm initial={data} />;
}

function PromoForm({ initial }: { initial: PromoSettings }) {
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const today = kyivDay();
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const { topBar, freeShipping } = form;
  const customColor = isCustomColor(topBar.color);
  // Останній свій колір: повернувшись до «Свій колір» після готового, власниця бачить свій відтінок
  const [lastCustom, setLastCustom] = useState<`#${string}`>(isCustomColor(initial.topBar.color) ? initial.topBar.color : "#7c3aed");

  const setBar = (patch: Partial<PromoSettings["topBar"]>) => {
    setNotice(null);
    setForm((f) => ({ ...f, topBar: { ...f.topBar, ...patch } }));
  };
  const setShipping = (patch: Partial<PromoSettings["freeShipping"]>) => {
    setNotice(null);
    setForm((f) => ({ ...f, freeShipping: { ...f.freeShipping, ...patch } }));
  };
  const setMessage = (i: number, patch: Partial<TopBarMessage>) =>
    setBar({ messages: topBar.messages.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const move = (i: number, by: number) => {
    const list = [...topBar.messages];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    setBar({ messages: list });
  };

  const save = async () => {
    setBusy(true);
    setErrors({});
    setNotice(null);
    try {
      const result = await adminFetch<PromoSettings>("/api/admin/promo", { method: "PUT", body: form });
      setForm(result);
      setSaved(result);
      setNotice({ ok: true, text: "Збережено — смужка й умови акції вже на сайті." });
    } catch (e) {
      const err = e as ApiError;
      setErrors(err.errors ?? {});
      setNotice({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const shippingStatus = freeShipping.enabled
    ? periodStatus(freeShipping.start, freeShipping.end, today, "Закінчилась")
    : { tone: "bg-[#f1f3f5] text-[#6b7f8c]", text: "Вимкнена" };

  return (
    // grid-cols-1 (minmax(0,1fr)): інакше бігучий рядок у попередньому перегляді розтягує колонку на всю свою довжину
    <div className="grid grid-cols-1 gap-6 pb-24">
      <Panel>
        <h2 className="text-lg font-extrabold">Як виглядає смужка сьогодні</h2>
        <p className="mt-1 text-sm text-[#527083]">Попередній перегляд з урахуванням дат. На сайті зміниться після «Зберегти».</p>
        <div className="mt-4 overflow-hidden rounded-2xl border border-[#e3edf3]" data-testid="top-bar-preview">
          <TopBar bar={topBar} now={new Date()} preview />
          {!topBar.fallback && !topBar.messages.length && <p className="p-4 text-sm text-[#527083]">Смужки на сайті не буде.</p>}
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Написи над сайтом</h2>
            <p className="mt-1 text-sm text-[#527083]">
              Діючі сьогодні написи біжать по черзі. Дати — включно; без дат напис показується завжди.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBar({ messages: [...topBar.messages, EMPTY_MESSAGE] })}
            disabled={topBar.messages.length >= MAX_MESSAGES}
            className="inline-flex items-center gap-2 rounded-full bg-[#eef6fb] px-4 py-2 text-sm font-extrabold text-[#067eb7] transition hover:bg-[#dff4ff] disabled:opacity-50"
          >
            + Додати напис
          </button>
        </div>

        {topBar.messages.length === 0 && (
          <p className="mt-4 rounded-2xl bg-[#f3f6f9] px-4 py-3 text-sm text-[#527083]">Написів немає — показується звичайний напис нижче.</p>
        )}

        <ol className="mt-4 grid gap-4">
          {topBar.messages.map((m, i) => {
            const status = periodStatus(m.start, m.end, today);
            const err = (f: string) => errors[`topBar.messages.${i}.${f}`];
            const id = (f: string) => `msg-${i}-${f}`;
            return (
              <li key={i} className="rounded-2xl border border-[#e3edf3] p-4" aria-label={`Напис ${i + 1}`}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <b className="text-sm">Напис {i + 1}</b>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${status.tone}`}>{status.text}</span>
                  <span className="ml-auto flex gap-1">
                    <IconButton label={`Вище: напис ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>
                      ↑
                    </IconButton>
                    <IconButton label={`Нижче: напис ${i + 1}`} disabled={i === topBar.messages.length - 1} onClick={() => move(i, 1)}>
                      ↓
                    </IconButton>
                    <IconButton label={`Видалити напис ${i + 1}`} onClick={() => setBar({ messages: topBar.messages.filter((_, j) => j !== i) })}>
                      <Icon name="close" className="h-4 w-4" />
                    </IconButton>
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field id={id("bold")} label="Виділений текст (жирний)" optional hint="Напр. «БЕЗКОШТОВНА ДОСТАВКА!»">
                    <input id={`field-${id("bold")}`} value={m.bold} maxLength={LIMITS.bold} onChange={(e) => setMessage(i, { bold: e.target.value })} className={inputCls()} />
                  </Field>
                  <Field id={id("text")} label="Текст" error={err("text")}>
                    <input id={`field-${id("text")}`} value={m.text} maxLength={LIMITS.text} onChange={(e) => setMessage(i, { text: e.target.value })} className={inputCls(err("text"))} />
                  </Field>
                  <Field id={id("link")} label="Куди веде клік" optional error={err("link")} hint="Сторінка сайту (напр. /delivery) або https://…">
                    <input
                      id={`field-${id("link")}`}
                      value={m.link}
                      list="promo-link-suggestions"
                      maxLength={LIMITS.link}
                      onChange={(e) => setMessage(i, { link: e.target.value.trim() })}
                      className={inputCls(err("link"))}
                    />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field id={id("start")} label="Показувати з" optional error={err("start")}>
                      <input id={`field-${id("start")}`} type="date" value={m.start} onChange={(e) => setMessage(i, { start: e.target.value })} className={inputCls(err("start"))} />
                    </Field>
                    <Field id={id("end")} label="до (включно)" optional error={err("end")}>
                      <input id={`field-${id("end")}`} type="date" value={m.end} onChange={(e) => setMessage(i, { end: e.target.value })} className={inputCls(err("end"))} />
                    </Field>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <datalist id="promo-link-suggestions">
          {LINK_SUGGESTIONS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>

        <Field
          id="promo-fallback"
          label="Звичайний напис — коли жоден напис зараз не діє"
          optional
          hint="Порожньо — тоді смужки не буде"
          className="mt-5"
        >
          <input id="field-promo-fallback" value={topBar.fallback} maxLength={LIMITS.fallback} onChange={(e) => setBar({ fallback: e.target.value })} className={inputCls()} />
        </Field>

        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-bold">Колір смужки</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <label
                key={c.id}
                className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-2 text-sm font-bold transition ${
                  topBar.color === c.id ? "border-[#098fd0] bg-[#eef6fb]" : "border-[#e3edf3] hover:border-[#b9d9ec]"
                }`}
              >
                <input type="radio" name="promo-color" className="sr-only" checked={topBar.color === c.id} onChange={() => setBar({ color: c.id })} />
                <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: c.swatch }} aria-hidden="true" />
                {c.label}
              </label>
            ))}
            {/* Свій колір — будь-який з палітри; колір тексту сайт підбере сам (білий чи темний) */}
            <label
              className={`flex cursor-pointer items-center gap-2 rounded-full border-2 px-3 py-2 text-sm font-bold transition ${
                customColor ? "border-[#098fd0] bg-[#eef6fb]" : "border-[#e3edf3] hover:border-[#b9d9ec]"
              }`}
            >
              <input type="radio" name="promo-color" className="sr-only" checked={customColor} onChange={() => setBar({ color: lastCustom })} />
              <span className="h-5 w-5 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: "conic-gradient(#e5484d,#ffd51f,#1f9d55,#0aa4e8,#7c3aed,#e5484d)" }} aria-hidden="true" />
              Свій колір
            </label>
          </div>
          {customColor && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label htmlFor="field-promo-custom-color" className="text-sm font-bold">
                Оберіть колір
              </label>
              <input
                id="field-promo-custom-color"
                type="color"
                value={topBar.color}
                onChange={(e) => {
                  setLastCustom(e.target.value as `#${string}`);
                  setBar({ color: e.target.value as `#${string}` });
                }}
                className="h-11 w-16 cursor-pointer rounded-xl border border-[#d5e5ef] bg-white p-1"
              />
              <code className="rounded-lg bg-[#f3f6f9] px-2 py-1 text-xs text-[#264e65]">{topBar.color}</code>
              <span className="text-xs text-[#527083]">Текст — {textColorOn(topBar.color) === "#ffffff" ? "білий" : "темний"}, щоб його було добре видно</span>
            </div>
          )}
        </fieldset>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-extrabold">Акція: безкоштовна доставка</h2>
          <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${shippingStatus.tone}`} data-testid="free-shipping-status">
            {shippingStatus.text}
          </span>
        </div>
        <p className="mt-1 text-sm text-[#527083]">
          За цими умовами рахують кошик і оформлення замовлення: від суми доставку сплачує магазин. Напис у смужці про акцію
          змінюйте окремо, вище.
        </p>
        <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="h-5 w-5 accent-[#098fd0]" checked={freeShipping.enabled} onChange={(e) => setShipping({ enabled: e.target.checked })} />
          Акція увімкнена
        </label>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Field id="fs-from" label="Від суми, ₴" error={errors["freeShipping.from"]} hint={freeShipping.from > 0 ? formatPrice(freeShipping.from) : undefined}>
            <input
              id="field-fs-from"
              inputMode="numeric"
              value={freeShipping.from || ""}
              onChange={(e) => setShipping({ from: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              className={inputCls(errors["freeShipping.from"])}
            />
          </Field>
          <Field id="fs-start" label="Діє з" optional error={errors["freeShipping.start"]}>
            <input id="field-fs-start" type="date" value={freeShipping.start} onChange={(e) => setShipping({ start: e.target.value })} className={inputCls(errors["freeShipping.start"])} />
          </Field>
          <Field id="fs-end" label="до (включно)" optional error={errors["freeShipping.end"]}>
            <input id="field-fs-end" type="date" value={freeShipping.end} onChange={(e) => setShipping({ end: e.target.value })} className={inputCls(errors["freeShipping.end"])} />
          </Field>
        </div>
      </Panel>

      {/* Кнопка завжди під рукою внизу екрана */}
      <div className="sticky bottom-3 z-30 flex items-center gap-3 rounded-[22px] bg-[#082c45] px-4 py-3 text-white shadow-[0_18px_40px_rgba(8,44,69,.3)] sm:bottom-4 sm:p-4">
        <p className="min-w-0 text-xs sm:text-sm" role="status">
          {notice ? (
            <b className={notice.ok ? "text-[#7be3a4]" : "text-[#ffb4b4]"}>{notice.text}</b>
          ) : dirty ? (
            <>
              <b className="text-[#ffd51f]">Є незбережені зміни.</b> Кожне збереження перебудовує сайт — змініть усе, а тоді збережіть.
            </>
          ) : (
            "Усі зміни збережено."
          )}
        </p>
        <button
          type="button"
          onClick={save}
          disabled={busy || !dirty}
          className="ml-auto shrink-0 rounded-full bg-[#ffd51f] px-5 py-2.5 text-sm font-extrabold text-[#082c45] transition hover:bg-[#ffe044] disabled:opacity-50 sm:px-6"
        >
          {busy ? "Зберігаємо…" : "Зберегти"}
        </button>
      </div>
    </div>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-full bg-[#f3f6f9] text-sm font-black text-[#264e65] transition hover:bg-[#e3edf3] disabled:opacity-40"
    >
      {children}
    </button>
  );
}
