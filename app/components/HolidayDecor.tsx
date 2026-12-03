"use client";

/* eslint-disable @next/next/no-img-element -- маленькі декоративні картинки з public/holiday, оптимізація не потрібна */
import { useSyncExternalStore } from "react";
import { holidaySeason } from "./shop-config";

/*
 * Новорічні прикраси сайту — малюнки, які обрала власниця (public/holiday/*.webp),
 * стилі — globals.css, розділ «Новорічні прикраси». Усі декоративні: aria-hidden,
 * не перехоплюють кліки; якщо в системі вимкнено анімації — нічого не гойдається.
 */

const subscribe = () => () => {};

/**
 * Чи новорічний період. Як і для акції: у серверному HTML — так (сторінки
 * пререндеряться, читати час там не можна), браузер перевіряє дату сам
 */
export const useHolidaySeason = () =>
  useSyncExternalStore(
    subscribe,
    () => holidaySeason(),
    () => true,
  );

const src = (name: string) => `/holiday/${name}.webp`;

/** Гілочка падуба з кульками — на краї смуги акції. flip — для правого краю */
export function BarHolly({ flip = false }: { flip?: boolean }) {
  return (
    <span className={`promo-sprig ${flip ? "promo-sprig-right" : "promo-sprig-left"}`} aria-hidden="true" data-testid="promo-sprig">
      <img src={src("holly")} alt="" width={40} height={40} className={flip ? "-scale-x-100" : ""} />
    </span>
  );
}

/** Ялинкова гілка з кулькою — між повтореннями тексту в бігучому рядку */
export function MarqueeBranch() {
  return <img src={src("branch")} alt="" width={26} height={26} className="promo-branch" aria-hidden="true" data-testid="promo-sep" />;
}

/*
 * Кульки на ниточках під шапкою сайту — по краях, щоб не закривати вміст.
 * Ниточка на малюнку починається з верхнього краю — кулька «висить» на шапці.
 * phone — показувати й на вузькому екрані (там лише по одній з кожного боку)
 */
const HANGING = [
  { name: "bauble-bows", left: 3.5, phone: true },
  { name: "baubles-flat", left: 10, phone: false },
  { name: "baubles-outline", left: 89, phone: false },
  { name: "baubles-stripes", left: 96, phone: true },
];

/**
 * leftSide — чи вішати кульки й ліворуч. На головній — так (там під шапкою фото),
 * на інших сторінках ліворуч під шапкою «хлібні крихти» й заголовок — лише праворуч
 */
export function HangingDecor({ leftSide = true }: { leftSide?: boolean }) {
  return (
    <div className="hanging-decor" aria-hidden="true" data-testid="hanging-decor">
      {HANGING.filter((d) => leftSide || d.left > 50).map((d, i) => (
        <img
          key={d.name}
          src={src(d.name)}
          alt=""
          width={64}
          height={64}
          className={`hanging-item ${d.phone ? "" : "hidden md:block"}`}
          style={{ left: `${d.left}%`, animationDelay: `${-i * 0.9}s`, animationDuration: `${3.4 + (i % 2) * 0.8}s` }}
        />
      ))}
    </div>
  );
}

/* Сніг на банері головної: положення й швидкість — з номера сніжинки (однакові на сервері й у браузері) */
const FLAKES = Array.from({ length: 40 }, (_, i) => {
  const r = (n: number) => (((i + 1) * 9301 + n * 49297) % 233280) / 233280;
  return {
    left: r(1) * 100,
    size: 3 + r(2) * 5,
    duration: 9 + r(3) * 10,
    delay: -r(4) * 18,
    drift: (r(5) - 0.5) * 70,
    opacity: 0.6 + r(6) * 0.4,
  };
});

export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true" data-testid="snowfall">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Три кульки зі сніжинками — у куток розділу на головній */
export function CornerBaubles({ className = "" }: { className?: string }) {
  return <img src={src("baubles-trio")} alt="" width={120} height={120} className={`corner-baubles ${className}`} aria-hidden="true" data-testid="corner-baubles" />;
}
