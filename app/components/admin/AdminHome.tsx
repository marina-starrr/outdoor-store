"use client";

/* eslint-disable @next/next/no-img-element -- фото зі сховища, як і мініатюри товарів */
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "../Icon";
import { resizeImage } from "../photo";
import AdminShell, { LoadError, Panel, UploadsOffNote } from "./AdminShell";
import { ApiError, adminFetch, useAdminData } from "./api";
import { uploadProductPhoto } from "./photo-upload";

/*
 * «Головна сторінка»: фонове фото великого банера з написом «Family Camping».
 * Власник завантажує своє фото або повертає стандартне.
 */

type Data = { heroImage: string | null; migrated: boolean };

const DEFAULT_PREVIEW = "/family-camping-winter-640.webp";

export default function AdminHome() {
  return (
    <AdminShell title="Головна сторінка">
      <HomeView />
    </AdminShell>
  );
}

function HomeView() {
  const { data, error, reload, setData } = useAdminData<Data>("/api/admin/site-settings");
  const [busy, setBusy] = useState<"photo" | "save" | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploadsEnabled, setUploadsEnabled] = useState<boolean | null>(null);
  const [uploadsLocal, setUploadsLocal] = useState(false);

  useEffect(() => {
    adminFetch<{ enabled: boolean; local?: boolean }>("/api/admin/uploads")
      .then((d) => {
        setUploadsEnabled(d.enabled);
        setUploadsLocal(!!d.local);
      })
      .catch(() => setUploadsEnabled(false));
  }, []);

  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Panel><p className="text-sm text-[#527083]">Завантаження…</p></Panel>;

  const save = async (heroImage: string | null) => {
    setBusy("save");
    try {
      const r = await adminFetch<{ heroImage: string | null }>("/api/admin/site-settings", { method: "PUT", body: { heroImage } });
      setData({ ...data, heroImage: r.heroImage });
      setNotice({ ok: true, text: heroImage ? "Нове фото вже на головній сторінці." : "Повернули стандартне фото." });
    } catch (e) {
      setNotice({ ok: false, text: (e as ApiError).message });
    } finally {
      setBusy(null);
    }
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy("photo");
    setNotice(null);
    let url: string;
    try {
      url = await uploadProductPhoto(file);
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
      setBusy(null);
      return;
    }
    await save(url);
  };

  const preview = data.heroImage ? resizeImage(data.heroImage, 800) : DEFAULT_PREVIEW;

  return (
    <div className="grid gap-5">
      {!data.migrated && (
        <p role="alert" className="rounded-2xl bg-[#fff7d6] px-4 py-3 text-sm text-[#6b5800]">
          Щоб змінювати фото, спершу запустіть міграцію <b>supabase/migrations/20261203000000_free_shipping_site_settings.sql</b> у
          Supabase → SQL Editor. Поки що на головній — стандартне фото.
        </p>
      )}
      {notice && (
        <p role={notice.ok ? "status" : "alert"} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${notice.ok ? "bg-[#e7f7ee] text-[#1f7a45]" : "bg-[#fdecec] text-[#c53035]"}`}>
          {notice.text}
        </p>
      )}

      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">Фонове фото головної</h2>
            <p className="mt-0.5 text-sm text-[#527083]">Великий банер угорі головної сторінки з написом «Family Camping».</p>
          </div>
          <Link href="/" target="_blank" className="inline-flex items-center gap-1.5 rounded-full bg-[#eef6fb] px-4 py-2 text-xs font-extrabold text-[#067eb7] transition hover:bg-[#dff4ff]">
            Відкрити головну <Icon name="arrow" className="h-3.5 w-3.5 -rotate-45" />
          </Link>
        </div>

        {/* Прев'ю — як на сайті: фото на весь банер, напис по центру */}
        <div className="relative mt-5 grid aspect-[16/9] place-items-center overflow-hidden rounded-[18px] bg-[#063e62] sm:aspect-[21/9]">
          <img src={preview} alt="" data-testid="admin-hero-preview" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(ellipse 46% 44% at 50% 44%, rgba(0,0,0,.34), rgba(0,0,0,.2) 55%, transparent 100%)" }} />
          <p aria-hidden="true" className="relative text-center text-[clamp(1.8rem,6vw,3.6rem)] font-black leading-[0.85] tracking-[-0.06em] text-white">
            Family
            <span className="block text-[#ffff00]">Camping</span>
          </p>
        </div>
        <p className="mt-2 text-xs text-[#8aa5b5]">
          {data.heroImage ? "Зараз — ваше фото." : "Зараз — стандартне фото (зимовий будиночок у лісі)."} Найкраще — горизонтальне фото, де
          головне в центрі: на телефоні краї обрізаються. Фото з телефона зменшується автоматично.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {uploadsEnabled !== false && data.migrated && (
            <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#ffd51f] px-5 py-2.5 text-sm font-extrabold transition hover:bg-[#ffe044] focus-within:ring-4 focus-within:ring-amber-200 ${busy || uploadsEnabled === null ? "pointer-events-none opacity-60" : ""}`}>
              {busy === "photo" ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                  <span role="status">Завантажуємо…</span>
                </>
              ) : data.heroImage ? (
                "Замінити фото"
              ) : (
                "Завантажити своє фото"
              )}
              <input type="file" accept="image/*" className="sr-only" aria-label="Фонове фото головної" disabled={!!busy} onChange={(e) => { onPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
          {data.heroImage && (
            <button type="button" onClick={() => save(null)} disabled={!!busy} className="rounded-full px-5 py-2.5 text-sm font-bold text-[#c53035] transition hover:bg-[#fdecec] disabled:opacity-60">
              {busy === "save" ? "Зберігаємо…" : "Повернути стандартне фото"}
            </button>
          )}
        </div>
        {uploadsEnabled === false && (
          <UploadsOffNote local={uploadsLocal} className="mt-3" />
        )}
      </Panel>
    </div>
  );
}
