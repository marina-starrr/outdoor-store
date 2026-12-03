"use client";

/* eslint-disable @next/next/no-img-element -- фото категорій зі сховища й Unsplash, як і мініатюри товарів */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_CATEGORY_IMAGE, setCategories, type CategoryInfo } from "../catalog-data";
import { Field, inputCls } from "../form-ui";
import Icon from "../Icon";
import { resizeImage } from "../photo";
import AdminShell, { LoadError, Panel, UploadsOffNote } from "./AdminShell";
import { ApiError, adminFetch, useAdminData } from "./api";
import { uploadProductPhoto } from "./photo-upload";

/*
 * Категорії: додати нову, змінити назву, тексти й фото, порядок, «на головній»,
 * приховати. Видалити можна лише порожню категорію, додану тут.
 * Товари переносять у категорію в картці товару або списком у «Товарах».
 */

type Data = { categories: CategoryInfo[]; counts: Record<string, number>; migrated: boolean };

type Form = {
  name: string;
  title: string;
  subtitle: string;
  /** null — без власного фото (для початкових — фото з сайту) */
  image: string | null;
  position: string;
  featured: boolean;
  hidden: boolean;
};

const formOf = (c?: CategoryInfo, nextPosition = 100): Form => ({
  name: c?.name ?? "",
  title: c && c.title !== c.name ? c.title : "",
  subtitle: c?.subtitle ?? "",
  image: c?.customImage ? c.image : null,
  position: String(c?.popularity ?? nextPosition),
  featured: !!c?.featured,
  hidden: !!c?.hidden,
});

export default function AdminCategories() {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  return (
    <AdminShell
      title="Категорії"
      actions={
        <button
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-2 rounded-full bg-[#ffd51f] px-5 py-2.5 text-sm font-extrabold shadow-[0_8px_20px_rgba(255,213,31,.35)] transition hover:bg-[#ffe044]"
        >
          <span className="text-lg leading-none">+</span> Додати категорію
        </button>
      }
    >
      <CategoriesView editing={editing} setEditing={setEditing} />
    </AdminShell>
  );
}

function CategoriesView({ editing, setEditing }: { editing: string | "new" | null; setEditing: (v: string | "new" | null) => void }) {
  const { data, error, reload, setData } = useAdminData<Data>("/api/admin/categories");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Panel><p className="text-sm text-[#527083]">Завантаження…</p></Panel>;

  const current = editing && editing !== "new" ? data.categories.find((c) => c.slug === editing) : undefined;
  const nextPosition = Math.max(0, ...data.categories.map((c) => c.popularity)) + 1;

  const saved = (category: CategoryInfo, created: boolean) => {
    const categories = created ? [...data.categories, category] : data.categories.map((c) => (c.slug === category.slug ? category : c));
    categories.sort((a, b) => a.popularity - b.popularity || a.name.localeCompare(b.name, "uk"));
    setData({ ...data, categories });
    // Довідник у браузері — щоб нова назва одразу була в списках товарів
    setCategories(categories);
    setEditing(null);
    setNotice({ ok: true, text: created ? `Категорію «${category.name}» додано. Тепер перенесіть у неї товари: «Товари» → фільтр → «Перенести показані».` : `Зміни в «${category.name}» збережено — на сайті вони вже видно.` });
  };

  const deleted = (slug: string) => {
    const categories = data.categories.filter((c) => c.slug !== slug);
    setData({ ...data, categories });
    setCategories(categories);
    setEditing(null);
    setNotice({ ok: true, text: "Категорію видалено" });
  };

  return (
    <div className="grid gap-5">
      {!data.migrated && (
        <p role="alert" className="rounded-2xl bg-[#fff7d6] px-4 py-3 text-sm text-[#6b5800]">
          Щоб додавати й змінювати категорії, спершу запустіть міграцію <b>supabase/migrations/20261202000000_categories.sql</b> у Supabase → SQL Editor.
          Поки що сайт показує 21 початкову категорію.
        </p>
      )}
      {notice && (
        <p role="status" className={`rounded-2xl px-4 py-3 text-sm font-semibold ${notice.ok ? "bg-[#e7f7ee] text-[#1f7a45]" : "bg-[#fdecec] text-[#c53035]"}`}>
          {notice.text}
        </p>
      )}

      {editing && (editing === "new" || current) && (
        <CategoryEditor
          key={editing}
          category={current}
          count={current ? (data.counts[current.slug] ?? 0) : 0}
          nextPosition={nextPosition}
          onCancel={() => setEditing(null)}
          onSaved={saved}
          onDeleted={deleted}
        />
      )}

      <Panel className="!p-0">
        <p className="border-b border-[#e3edf3] px-5 py-3 text-sm text-[#527083]">
          {data.categories.length} категорій · порядок — як у меню й каталозі сайту
        </p>
        <ul className="divide-y divide-[#e3edf3]" data-testid="admin-categories">
          {data.categories.map((c) => (
            <li
              key={c.slug}
              className={`grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 px-4 py-3.5 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:px-5 ${c.hidden ? "bg-[#f7fafc]" : ""}`}
              data-testid={`admin-category-${c.slug}`}
            >
              <img src={resizeImage(c.image, 320)} alt="" className={`h-12 w-[72px] rounded-[12px] object-cover sm:h-14 sm:w-24 ${c.hidden ? "opacity-40 grayscale" : ""}`} loading="lazy" />
              <div className="min-w-0">
                <button onClick={() => setEditing(c.slug)} className="line-clamp-1 text-left font-extrabold hover:text-[#098fd0]">
                  {c.name}
                </button>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#527083]">
                  <span>{data.counts[c.slug] ?? 0} тов.</span>
                  <span className="break-all font-mono text-[#8aa5b5]">/catalog/{c.slug}</span>
                  {c.featured && <span className="rounded-full bg-[#fff4c2] px-2 py-0.5 font-bold text-[#8a6100]">На головній</span>}
                  {c.hidden && <span className="rounded-full bg-[#e3edf3] px-2 py-0.5 font-bold text-[#527083]">Прихована</span>}
                  {!c.customImage && <span className="rounded-full bg-[#eef6fb] px-2 py-0.5 font-bold text-[#527083]">Без свого фото</span>}
                </p>
              </div>
              <div className="col-span-2 flex items-center gap-1.5 pl-[88px] sm:col-span-1 sm:pl-0">
                <button onClick={() => setEditing(c.slug)} className="rounded-full bg-[#eef6fb] px-3.5 py-2 text-xs font-extrabold text-[#067eb7] transition hover:bg-[#dff4ff]">
                  Редагувати
                </button>
                {!c.hidden && (
                  <Link href={`/catalog/${c.slug}`} target="_blank" aria-label={`Відкрити «${c.name}» на сайті`} className="grid h-8 w-8 place-items-center rounded-full text-[#8aa5b5] transition hover:bg-[#eef6fb] hover:text-[#098fd0]">
                    <Icon name="arrow" className="h-4 w-4 -rotate-45" />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function CategoryEditor({
  category,
  count,
  nextPosition,
  onCancel,
  onSaved,
  onDeleted,
}: {
  category?: CategoryInfo;
  count: number;
  nextPosition: number;
  onCancel: () => void;
  onSaved: (c: CategoryInfo, created: boolean) => void;
  onDeleted: (slug: string) => void;
}) {
  const [form, setForm] = useState<Form>(() => formOf(category, nextPosition));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"save" | "photo" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadsEnabled, setUploadsEnabled] = useState<boolean | null>(null);
  const [uploadsLocal, setUploadsLocal] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const isNew = !category;

  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    panelRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    adminFetch<{ enabled: boolean; local?: boolean }>("/api/admin/uploads")
      .then((d) => {
        setUploadsEnabled(d.enabled);
        setUploadsLocal(!!d.local);
      })
      .catch(() => setUploadsEnabled(false));
  }, []);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
    setMessage("");
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy("photo");
    setMessage("");
    try {
      set("image", await uploadProductPhoto(file));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setErrors({ name: "Вкажіть назву категорії" });
    setBusy("save");
    setMessage("");
    const body = { ...form, title: form.title.trim() || form.name.trim(), position: Number(form.position) };
    try {
      const r = isNew
        ? await adminFetch<{ category: CategoryInfo }>("/api/admin/categories", { method: "POST", body })
        : await adminFetch<{ category: CategoryInfo }>(`/api/admin/categories/${category.slug}`, { method: "PATCH", body });
      onSaved(r.category, isNew);
    } catch (err) {
      const apiErr = err as ApiError;
      setErrors(apiErr.errors ?? {});
      setMessage(apiErr.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!category) return;
    setBusy("delete");
    setMessage("");
    try {
      await adminFetch(`/api/admin/categories/${category.slug}`, { method: "DELETE" });
      onDeleted(category.slug);
    } catch (err) {
      setMessage((err as ApiError).message);
      setConfirmDelete(false);
    } finally {
      setBusy(null);
    }
  };

  const preview = form.image ?? (category && !category.customImage ? category.image : DEFAULT_CATEGORY_IMAGE);
  const canDelete = category && !category.builtin;

  return (
    <div ref={panelRef} className="scroll-mt-28">
      <Panel>
        <form onSubmit={save} noValidate aria-label={isNew ? "Нова категорія" : `Категорія ${category.name}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">{isNew ? "Нова категорія" : category.name}</h2>
              {category && (
                <p className="mt-0.5 text-sm text-[#527083]">
                  Адреса: <span className="font-mono">/catalog/{category.slug}</span> · {count} тов.
                </p>
              )}
            </div>
            <button type="button" onClick={onCancel} aria-label="Закрити" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eef6fb] text-[#264e65] transition hover:bg-[#dff4ff]">
              <Icon name="close" className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="grid content-start gap-4">
              <Field id="cat-name" label="Назва" error={errors.name} hint="Так категорія називається в меню, каталозі й фільтрах">
                <input id="field-cat-name" value={form.name} maxLength={60} onChange={(e) => set("name", e.target.value)} className={inputCls(errors.name)} />
              </Field>
              <Field id="cat-title" label="Заголовок сторінки" optional hint="Великий заголовок на сторінці категорії; без нього — назва">
                <input id="field-cat-title" value={form.title} maxLength={120} placeholder={form.name} onChange={(e) => set("title", e.target.value)} className={inputCls()} />
              </Field>
              <Field id="cat-subtitle" label="Короткий опис" optional hint="Рядок під заголовком і опис для Google">
                <textarea id="field-cat-subtitle" value={form.subtitle} maxLength={300} rows={2} onChange={(e) => set("subtitle", e.target.value)} className={inputCls()} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-start">
                <Field id="cat-position" label="Порядок" error={errors.position} hint="Менше — вище">
                  <input id="field-cat-position" inputMode="numeric" value={form.position} onChange={(e) => set("position", e.target.value.replace(/\D/g, ""))} className={inputCls(errors.position)} />
                </Field>
                <div className="grid gap-2.5 sm:pt-7">
                  <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                    <input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#098fd0]" />
                    <span>
                      <b>На головній</b> — у блоці «Обирай свою пригоду» (до 8 категорій)
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                    <input type="checkbox" checked={form.hidden} onChange={(e) => set("hidden", e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#098fd0]" />
                    <span>
                      <b>Прихована</b> — немає в меню й каталозі, її товари покупці не бачать
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-bold">Фото категорії</p>
              <div className="overflow-hidden rounded-[16px] bg-[#eef6fb]">
                <img src={resizeImage(preview, 640)} alt="" className="aspect-[2/1] w-full object-cover" />
              </div>
              <p className="mt-1.5 text-xs text-[#8aa5b5]">
                {form.image ? "Власне фото." : category?.builtin ? "Зараз — фото з сайту." : "Зараз — загальне фото."} Найкраще — горизонтальне, 2:1. Фото з телефона зменшується
                автоматично.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {uploadsEnabled !== false && (
                  <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#eef6fb] px-4 py-2 text-xs font-extrabold text-[#067eb7] transition hover:bg-[#dff4ff] focus-within:ring-4 focus-within:ring-sky-200 ${busy === "photo" || uploadsEnabled === null ? "pointer-events-none opacity-60" : ""}`}>
                    {busy === "photo" ? (
                      <>
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                        <span role="status">Завантажуємо…</span>
                      </>
                    ) : form.image ? (
                      "Замінити фото"
                    ) : (
                      "Завантажити фото"
                    )}
                    <input type="file" accept="image/*" className="sr-only" aria-label="Фото категорії" disabled={busy === "photo"} onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                )}
                {form.image && (
                  <button type="button" onClick={() => set("image", null)} className="rounded-full px-4 py-2 text-xs font-bold text-[#c53035] transition hover:bg-[#fdecec]">
                    Прибрати фото
                  </button>
                )}
              </div>
              {uploadsEnabled === false && (
                <UploadsOffNote local={uploadsLocal} className="mt-2" />
              )}
              {errors.image && <p className="mt-1.5 text-xs font-semibold text-[#e5484d]">{errors.image}</p>}
            </div>
          </div>

          {message && <p role="alert" className="mt-4 rounded-xl bg-[#fdecec] px-3 py-2 text-sm font-semibold text-[#c53035]">{message}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#e3edf3] pt-4">
            <button type="submit" disabled={!!busy} className="rounded-full bg-[#ffd51f] px-7 py-3 text-sm font-extrabold shadow-[0_8px_20px_rgba(255,213,31,.35)] transition hover:bg-[#ffe044] disabled:opacity-60">
              {busy === "save" ? "Зберігаємо…" : isNew ? "Додати категорію" : "Зберегти зміни"}
            </button>
            <button type="button" onClick={onCancel} className="rounded-full px-5 py-3 text-sm font-bold text-[#527083] transition hover:bg-[#eef6fb]">
              Скасувати
            </button>
            {canDelete &&
              (confirmDelete ? (
                <span className="flex items-center gap-1.5 sm:ml-auto">
                  <span className="text-sm text-[#527083]">Видалити категорію?</span>
                  <button type="button" onClick={remove} disabled={busy === "delete"} className="rounded-full bg-[#e5484d] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#c53035] disabled:opacity-60">
                    Так, видалити
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-full px-3 py-2 text-xs font-bold text-[#527083] hover:bg-[#eef6fb]">
                    Ні
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={count > 0}
                  title={count > 0 ? "Спершу перенесіть товари в іншу категорію" : undefined}
                  className="rounded-full px-4 py-2.5 text-sm font-bold text-[#c53035] transition hover:bg-[#fdecec] disabled:cursor-not-allowed disabled:opacity-40 sm:ml-auto"
                >
                  Видалити
                </button>
              ))}
          </div>
          {canDelete && count > 0 && <p className="mt-2 text-xs text-[#8aa5b5]">Видалити можна лише порожню категорію — спершу перенесіть її {count} тов. в іншу.</p>}
          {category?.builtin && <p className="mt-2 text-xs text-[#8aa5b5]">Початкову категорію не видалити (на ній тримаються фільтри й правила постачальників), але її можна приховати.</p>}
        </form>
      </Panel>
    </div>
  );
}
