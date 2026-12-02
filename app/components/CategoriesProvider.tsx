"use client";

import type { ReactNode } from "react";
import { setCategories, type CategoryInfo } from "./catalog-data";

/*
 * Категорії з бази — у довідник catalog-data для браузера (categories, categoryBySlug).
 * Сервер читає їх у layout і передає сюди тими самими даними, що бачив сам, тож
 * сторінка в браузері збігається з HTML. Список невеликий (~3 КБ) — не каталог товарів.
 * Довідник оновлюється ще під час рендеру, до дочірніх компонентів, які його читають.
 */
export default function CategoriesProvider({ categories, children }: { categories: CategoryInfo[]; children: ReactNode }) {
  setCategories(categories);
  return children;
}
