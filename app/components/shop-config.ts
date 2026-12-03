/*
 * Знижки на сайті: промокоди, стара (перекреслена) ціна, фільтри «Зі знижкою»
 * і сортування «Найбільша знижка».
 *
 * Зараз ВИМКНЕНО (рішення власника перед запуском: знижок немає; до того ж товари
 * Ranger продаються строго за РРЦ — див. fixedPrice). Увімкнути — змінна
 * NEXT_PUBLIC_DISCOUNTS=1 у Vercel і новий деплой (значення вбудовується під час збірки).
 * Тести вмикають знижки, щоб сама функція лишалася перевіреною.
 */
export const discountsEnabled = () => process.env.NEXT_PUBLIC_DISCOUNTS === "1";

/*
 * Інформація про обмін і повернення (сторінка /returns, посилання, згадки в
 * кошику, на сторінці товару). З 29.11.2026 ПОКАЗУЄТЬСЯ — умови з розділу 6
 * договору оферти власника. Сховати знову — NEXT_PUBLIC_RETURNS=0 і новий деплой.
 */
export const returnsInfoEnabled = () => process.env.NEXT_PUBLIC_RETURNS !== "0";

/* ---------- Повернення (розділ 6 оферти) ---------- */

/** Скільки днів на повернення товару належної якості (календарні, не рахуючи дня купівлі) */
export const RETURN_DAYS_TEXT = "14 календарних днів, не рахуючи дня купівлі";
/** Строк повернення коштів після отримання товару продавцем */
export const REFUND_TERM = "5–7 робочих днів";

/**
 * Товари, які не підлягають поверненню як товар належної якості (Постанова КМУ № 172):
 * натільна білизна (термобілизна, термошкарпетки), рукавички, аерозолі (газові балони,
 * репеленти, просочення). Визначаємо за назвою товару
 */
// Репеленти — лише в аерозолі (спрей): браслет-репелент сюди не потрапляє
const NON_RETURNABLE = /білизн|шкарпет|перчатк|рукавич|балон|аерозол|спрей|просочен/iu;
export const isNonReturnable = (p: { name: string }) => NON_RETURNABLE.test(p.name);

/* ---------- Акція: безкоштовна доставка ---------- */

/*
 * Безкоштовна доставка для замовлень від 5000 ₴ — з 03.12.2026 до 03.01.2027
 * включно (за Києвом). Вартість доставки сплачує магазин (відправка «за рахунок
 * відправника»); у замовленні це позначка delivery.freeShipping.
 * Поріг — від суми всього кошика (після промокоду): якщо товари з різних складів
 * розбиваються на кілька замовлень, безкоштовна доставка діє для кожного з них.
 * Після кінцевої дати все повертається само — правити код не треба.
 */
export const FREE_SHIPPING_FROM = 5000;
/** Київ узимку — UTC+2 */
const FREE_SHIPPING_START = Date.parse("2026-12-03T00:00:00+02:00");
/** Перша мить ПІСЛЯ акції — 04.01.2027 00:00 за Києвом */
const FREE_SHIPPING_END = Date.parse("2027-01-04T00:00:00+02:00");
export const FREE_SHIPPING_UNTIL = "3 січня";
/** Для смуги вгорі сайту: «З 03.12 до 03.01» */
export const FREE_SHIPPING_DATES = "03.12 до 03.01";

/**
 * Чи діє зараз акція (сама умова суми — у cartTotals). На сервері — для
 * замовлення; у компонентах — лише через useFreeShippingPromo (free-shipping.ts)
 */
export const freeShippingActive = (now: Date = new Date()) => {
  const t = now.getTime();
  return t >= FREE_SHIPPING_START && t < FREE_SHIPPING_END;
};

/* ---------- Новорічні прикраси ---------- */

/*
 * Шапка Діда Мороза на логотипі, кульки під шапкою сайту, сніг на банері головної,
 * гілочки на смузі акції. З 03.12.2026 до 14.01.2027 включно (до Старого Нового року),
 * потім зникають самі
 */
const HOLIDAY_START = Date.parse("2026-12-03T00:00:00+02:00");
const HOLIDAY_END = Date.parse("2027-01-15T00:00:00+02:00");

export const holidaySeason = (now: Date = new Date()) => {
  const t = now.getTime();
  return t >= HOLIDAY_START && t < HOLIDAY_END;
};

/* ---------- Відправка ---------- */

/** До котрої години (за Києвом) замовлення в будні відправляємо того ж дня */
export const SHIP_CUTOFF_HOUR = 14;

/** Київський день тижня (0 — неділя … 6 — субота) і година */
function kyivNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Kyiv",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")!.value);
  const hour = Number(parts.find((p) => p.type === "hour")!.value);
  return { weekday, hour };
}

/**
 * Коли відправимо замовлення, оформлене зараз: «сьогодні» (будні до 14:00),
 * «завтра» (будні після 14:00, крім п'ятниці) або «в понеділок»
 */
export function shipDay(now: Date = new Date()): "сьогодні" | "завтра" | "в понеділок" {
  const { weekday, hour } = kyivNow(now);
  if (weekday >= 1 && weekday <= 5 && hour < SHIP_CUTOFF_HOUR) return "сьогодні";
  if (weekday >= 0 && weekday <= 4) return "завтра";
  return "в понеділок";
}
