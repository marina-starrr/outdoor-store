import { useSyncExternalStore } from "react";
import { freeShippingActive } from "./shop-config";

const subscribe = () => () => {};

/**
 * Чи діє акція «безкоштовна доставка» — для компонентів.
 *
 * Сторінки пререндеряться заздалегідь (cacheComponents), і читати поточний час
 * під час рендеру на сервері не можна. Тож у серверному HTML акція вважається
 * діючою (так сторінка не «блимає» звичайним написом увесь час акції), а браузер
 * одразу після гідратації перевіряє дату сам: після 03.01 напис і умови самі
 * повертаються до звичайних, без нового деплою.
 */
export const useFreeShippingPromo = () =>
  useSyncExternalStore(
    subscribe,
    () => freeShippingActive(),
    () => true,
  );
