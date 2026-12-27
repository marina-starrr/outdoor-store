"use client";

import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";
import { DEFAULT_PROMO, formatDay, freeShippingActive, type PromoSettings } from "../lib/promo";

/*
 * Смужка над сайтом і акція «безкоштовна доставка» в браузері. Налаштування (з адмінки)
 * приходять з сервера в layout (PromoProvider), а ЧИ ДІЄ акція сьогодні — перевіряє браузер.
 */

const PromoContext = createContext<PromoSettings>(DEFAULT_PROMO);

export function PromoProvider({ value, children }: { value: PromoSettings; children: ReactNode }) {
  return createElement(PromoContext.Provider, { value }, children);
}

export const usePromoSettings = () => useContext(PromoContext);

const subscribe = () => () => {};

/**
 * Акція «безкоштовна доставка» — для компонентів.
 *
 * Сторінки пререндеряться заздалегідь (cacheComponents), і читати поточний час
 * під час рендеру на сервері не можна. Тож у серверному HTML увімкнена акція вважається
 * діючою (сторінка не «блимає» звичайним написом увесь час акції), а браузер одразу
 * після гідратації перевіряє дату сам: коли акція закінчується, напис і умови самі
 * повертаються до звичайних, без нового деплою.
 */
export function useFreeShipping() {
  const { freeShipping } = usePromoSettings();
  const active = useSyncExternalStore(
    subscribe,
    () => freeShippingActive(freeShipping),
    () => freeShipping.enabled,
  );
  return {
    active,
    /** Поріг, ₴ */
    from: freeShipping.from,
    /** Для cartTotals: поріг, якщо акція діє, інакше null */
    activeFrom: active ? freeShipping.from : null,
    /** «до 3 січня»; без кінцевої дати — порожньо */
    until: freeShipping.end ? `до ${formatDay(freeShipping.end)}` : "",
    /** «з 3 грудня 2026 до 3 січня 2027 включно» */
    period: [
      freeShipping.start && `з ${formatDay(freeShipping.start, true)}`,
      freeShipping.end && `до ${formatDay(freeShipping.end, true)} включно`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/** Чи діє акція (коротко) */
export const useFreeShippingPromo = () => useFreeShipping().active;
