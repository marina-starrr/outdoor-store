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

/**
 * Псевдовипадкове число 0…1 з цілого «зерна» (mulberry32) — однакове на сервері й у браузері.
 * (Попередня лінійна формула давала майже однакові сніжинки через кожні 25 — вони падали парами.)
 */
function seeded(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const FLAKE_COUNT = 40;

/*
 * Сніг на банері головної: кожна сніжинка — у своїй смужці по ширині, а мить старту
 * перемішана кроком 17 (взаємно простим із 40): сусіди по ширині стартують далеко
 * одна від одної в часі — разом не падають. Розмір, швидкість, знос — випадкові
 */
const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const r = (n: number) => seeded(i * 101 + n * 7919);
  const duration = 9 + r(3) * 10;
  return {
    left: ((i + r(1)) / FLAKE_COUNT) * 100,
    size: 3 + r(2) * 5,
    duration,
    delay: -duration * ((((i * 17) % FLAKE_COUNT) + r(4) * 0.5) / FLAKE_COUNT),
    drift: (r(5) - 0.5) * 70,
    opacity: 0.6 + r(6) * 0.4,
  };
});

/** Для тестів: параметри сніжинок */
export const SNOWFLAKES = FLAKES;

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
