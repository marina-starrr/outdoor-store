"use client";

import { useSyncExternalStore } from "react";
import { holidaySeason } from "./shop-config";

/*
 * Новорічні прикраси сайту (стилі — globals.css, розділ «Новорічні прикраси»).
 * Усі декоративні: aria-hidden, не перехоплюють кліки; якщо в системі вимкнено
 * анімації — нічого не рухається (сніг не показується).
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

/** Шапка Діда Мороза — на логотип у шапці сайту */
export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={`santa-hat ${className}`} aria-hidden="true" data-testid="santa-hat">
      <path d="M5 25C8 13 18 4 31 6c-2 6-1.5 12 1 18Z" fill="#d62839" />
      <path d="M14 11c4-3 9-4.5 14-4.6" stroke="#b01e2f" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <rect x="2" y="21.5" width="33" height="8.5" rx="4.25" fill="#fff" />
      <circle cx="33" cy="6.5" r="4.6" fill="#fff" />
    </svg>
  );
}

/** Кулька на ниточці. length — довжина нитки, px */
function Bauble({ color, length, size }: { color: string; length: number; size: number }) {
  const h = length + size + 4;
  return (
    <svg viewBox={`0 0 ${size} ${h}`} width={size} height={h} aria-hidden="true">
      <line x1={size / 2} y1="0" x2={size / 2} y2={length} stroke="#ffd51f" strokeWidth="1" opacity=".85" />
      <rect x={size / 2 - 2.2} y={length} width="4.4" height="3.4" rx="1" fill="#c9a227" />
      <circle cx={size / 2} cy={length + 3 + size / 2} r={size / 2} fill={color} />
      {/* Відблиск */}
      <ellipse cx={size / 2 - size * 0.18} cy={length + 3 + size * 0.34} rx={size * 0.13} ry={size * 0.19} fill="#fff" opacity=".55" />
    </svg>
  );
}

/*
 * Кульки під шапкою сайту — ближче до країв, щоб не закривати вміст.
 * phone — чи показувати на вузькому екрані (там лише по одній з кожного боку)
 */
const BAUBLES = [
  { left: 4, color: "#ffd51f", length: 22, size: 16, phone: true },
  { left: 7, color: "#d62839", length: 10, size: 13, phone: false },
  { left: 11.5, color: "#33b8ff", length: 30, size: 15, phone: false },
  { left: 16, color: "#2fae66", length: 16, size: 12, phone: false },
  { left: 84, color: "#ffffff", length: 18, size: 12, phone: false },
  { left: 88.5, color: "#ffd51f", length: 32, size: 15, phone: false },
  { left: 93, color: "#d62839", length: 12, size: 13, phone: false },
  { left: 96, color: "#33b8ff", length: 24, size: 16, phone: true },
];

export function HangingBaubles() {
  return (
    <div className="hanging-baubles" aria-hidden="true" data-testid="hanging-baubles">
      {BAUBLES.map((b, i) => (
        <span
          key={i}
          className={`hanging-bauble ${b.phone ? "" : "hidden md:block"}`}
          style={{ left: `${b.left}%`, animationDelay: `${-(i * 0.7) % 4}s`, animationDuration: `${3.2 + (i % 3) * 0.6}s` }}
        >
          <Bauble color={b.color} length={b.length} size={b.size} />
        </span>
      ))}
    </div>
  );
}

/** Ялинкова гілочка з кулькою — на краї смуги акції. flip — для правого краю */
export function FirSprig({ flip = false }: { flip?: boolean }) {
  return (
    <span className={`promo-sprig ${flip ? "promo-sprig-right" : "promo-sprig-left"}`} aria-hidden="true" data-testid="promo-sprig">
      <svg viewBox="0 0 64 30" width="64" height="30" style={flip ? { transform: "scaleX(-1)" } : undefined}>
        {/* Гілка й голки */}
        <path d="M0 9C18 10 34 12 54 17" stroke="#14492b" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <g stroke="#2e8b57" strokeWidth="2" strokeLinecap="round">
          <path d="M6 9.5 10 3M12 10 16 3.6M18 10.6 22 4.4M24 11.3 28 5.4M30 12 34 6.6M36 13 40 8M42 14.2 46 9.6" />
          <path d="M6 9.5 9.6 16M12 10 15.6 16.8M18 10.6 21.4 17.6M24 11.3 27.2 18.4M30 12 33 19.4M36 13 38.6 20.4M42 14.2 44.4 21.2" />
        </g>
        <g stroke="#3fa66b" strokeWidth="1.4" strokeLinecap="round">
          <path d="M48 15.6 52 11.6M48 15.6 50.4 21.4" />
        </g>
        {/* Кулька й ягідки-вогники */}
        <line x1="31" y1="12.5" x2="31" y2="17" stroke="#ffd51f" strokeWidth="1" />
        <circle cx="31" cy="22.5" r="5.5" fill="#ffd51f" />
        <ellipse cx="29.3" cy="20.8" rx="1.3" ry="1.8" fill="#fff" opacity=".6" />
        <circle cx="13" cy="20" r="2.2" fill="#fff" />
        <circle cx="45" cy="6.2" r="2" fill="#33b8ff" />
      </svg>
    </span>
  );
}

/** Маленька гілочка біля сніжинки в бігучому рядку. flip — для правого боку */
export function MiniSprig({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 30 16" width="30" height="16" className="promo-mini-sprig" aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M29 8.5C20 8.2 11 7.4 1.5 5.5" stroke="#14492b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <g stroke="#3fa66b" strokeWidth="1.6" strokeLinecap="round">
        <path d="M6 6.4 8.6 1.8M11.5 7.2 14.2 2.4M17 7.8 19.8 3M22.5 8.2 25.2 3.6" />
        <path d="M6 6.4 8 11.4M11.5 7.2 13.4 12.4M17 7.8 18.8 13M22.5 8.2 24.2 13.4" />
      </g>
      <circle cx="15" cy="12.6" r="1.9" fill="#fff" />
      <circle cx="9" cy="2.6" r="1.5" fill="#ffd51f" />
    </svg>
  );
}

/* Сніг на банері головної: положення й швидкість — з номера сніжинки (однакові на сервері й у браузері) */
const FLAKES = Array.from({ length: 36 }, (_, i) => {
  const r = (n: number) => ((i * 9301 + n * 49297) % 233280) / 233280;
  return {
    left: r(1) * 100,
    size: 3 + r(2) * 5,
    duration: 9 + r(3) * 10,
    delay: -r(4) * 18,
    drift: (r(5) - 0.5) * 70,
    opacity: 0.55 + r(6) * 0.4,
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
