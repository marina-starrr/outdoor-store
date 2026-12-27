/*
 * Смужка над сайтом і акція «безкоштовна доставка» — налаштування з адмінки
 * (адмінка → «Смужка й акції», таблиця site_settings, ключі top_bar і free_shipping).
 * Спільний модуль: сервер (оформлення замовлення, перевірка форми) і браузер (смужка, кошик).
 *
 * Дати — дні за Києвом у вигляді «2027-01-03», обидві межі ВКЛЮЧНО; порожня — без обмеження.
 * Поки в базі нічого не збережено, діють значення за замовчуванням нижче — так, як було
 * до появи налаштувань (акція 03.12.2026–03.01.2027 від 5000 ₴).
 */

/**
 * Колір смужки: готовий («auto» — святковий червоний до кінця новорічного періоду (31.01),
 * потім синій) або будь-який свій з палітри — «#1f7a45»
 */
export const TOP_BAR_COLORS = ["auto", "red", "blue", "yellow", "green"] as const;
export type TopBarPreset = (typeof TOP_BAR_COLORS)[number];
export type TopBarColor = TopBarPreset | `#${string}`;

/** Свій колір з палітри: «#rrggbb» */
export const isCustomColor = (c: string): c is `#${string}` => /^#[0-9a-f]{6}$/i.test(c);

/**
 * Колір тексту на своєму фоні: темний на світлому, білий на темному
 * (відносна яскравість за WCAG; поріг — де контраст з обома однаковий)
 */
export function textColorOn(hex: string) {
  const lin = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
  return l > 0.179 ? "#082c45" : "#ffffff";
}

export type TopBarMessage = {
  /** Виділена (жирна) частина на початку, напр. «БЕЗКОШТОВНА ДОСТАВКА!»; може бути порожньою */
  bold: string;
  /** Решта напису */
  text: string;
  /** Куди веде клік: адреса сторінки сайту («/delivery») або https://…; порожньо — нікуди */
  link: string;
  /** Показувати з цього дня (включно); порожньо — одразу */
  start: string;
  /** Показувати до цього дня (включно); порожньо — без кінця */
  end: string;
};

export type TopBar = {
  color: TopBarColor;
  /** Написи, що біжать по черзі (показуються ті, чиї дати діють сьогодні) */
  messages: TopBarMessage[];
  /** Звичайний напис — коли жоден із написів зараз не діє; порожньо — смужки немає */
  fallback: string;
};

export type FreeShipping = {
  enabled: boolean;
  /** Від якої суми кошика доставка безкоштовна, ₴ */
  from: number;
  start: string;
  end: string;
};

export type PromoSettings = { topBar: TopBar; freeShipping: FreeShipping };

export const TOP_BAR_KEY = "top_bar";
export const FREE_SHIPPING_KEY = "free_shipping";

export const MAX_MESSAGES = 6;
export const LIMITS = { bold: 60, text: 160, link: 300, fallback: 160, from: 1_000_000 };

export const DEFAULT_FREE_SHIPPING: FreeShipping = { enabled: true, from: 5000, start: "2026-12-03", end: "2027-01-03" };

export const DEFAULT_TOP_BAR: TopBar = {
  color: "auto",
  messages: [
    { bold: "БЕЗКОШТОВНА ДОСТАВКА!", text: "З 03.12 до 03.01 на суму від 5000 грн", link: "/delivery", start: "2026-12-03", end: "2027-01-03" },
  ],
  fallback: "Доставка по всій Україні Новою поштою та Укрпоштою",
};

export const DEFAULT_PROMO: PromoSettings = { topBar: DEFAULT_TOP_BAR, freeShipping: DEFAULT_FREE_SHIPPING };

/* ---------- Дати ---------- */

const KYIV_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });

/** Сьогоднішній день за Києвом: «2027-01-03» */
export const kyivDay = (now: Date = new Date()) => KYIV_DAY.format(now);

/** День у межах (обидві включно; порожня межа — без обмеження) */
export const dayInRange = (day: string, start: string, end: string) => (!start || day >= start) && (!end || day <= end);

const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];

/** «2027-01-03» → «3 січня»; withYear — «3 січня 2027» */
export function formatDay(day: string, withYear = false) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** Чи діє акція «безкоштовна доставка» зараз (сама умова суми — у cartTotals) */
export const freeShippingActive = (fs: FreeShipping, now: Date = new Date()) => fs.enabled && dayInRange(kyivDay(now), fs.start, fs.end);

/** Написи смужки, що діють сьогодні */
export const activeMessages = (bar: TopBar, now: Date = new Date()) => {
  const day = kyivDay(now);
  return bar.messages.filter((m) => dayInRange(day, m.start, m.end));
};

/* ---------- Перевірка форми з адмінки ---------- */

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
/** Сторінка сайту («/delivery», «/catalog/tents?sort=price») або https-посилання; «//інший-сайт» — ні */
export const isValidLink = (v: string) => (/^\/(?!\/)[^\s"'<>\\]*$/.test(v) || /^https:\/\/[^\s"'<>\\]+$/i.test(v)) && v.length <= LIMITS.link;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export type PromoErrors = Record<string, string>;

/** Перевіряє налаштування з адмінки. Ключі помилок — як у формі: «messages.0.text», «freeShipping.from» */
export function validatePromo(body: unknown): { data?: PromoSettings; errors: PromoErrors } {
  const errors: PromoErrors = {};
  const b = (body ?? {}) as { topBar?: Partial<Record<keyof TopBar, unknown>>; freeShipping?: Partial<Record<keyof FreeShipping, unknown>> };
  const tb = b.topBar ?? {};
  const fsIn = b.freeShipping ?? {};

  const rawColor = typeof tb.color === "string" ? tb.color.trim().toLowerCase() : "";
  const color: TopBarColor | null = TOP_BAR_COLORS.includes(rawColor as TopBarPreset)
    ? (rawColor as TopBarPreset)
    : isCustomColor(rawColor)
      ? rawColor
      : null;
  if (!color) errors["topBar.color"] = "Оберіть колір";

  const rawMessages = Array.isArray(tb.messages) ? tb.messages : [];
  if (rawMessages.length > MAX_MESSAGES) errors["topBar.messages"] = `Не більше ${MAX_MESSAGES} написів`;
  const messages: TopBarMessage[] = rawMessages.slice(0, MAX_MESSAGES).map((raw, i) => {
    const m = (raw ?? {}) as Record<string, unknown>;
    const msg = {
      bold: str(m.bold, LIMITS.bold),
      text: str(m.text, LIMITS.text),
      link: str(m.link, LIMITS.link),
      start: str(m.start, 10),
      end: str(m.end, 10),
    };
    const at = `topBar.messages.${i}`;
    if (!msg.bold && !msg.text) errors[`${at}.text`] = "Напишіть текст";
    if (msg.link && !isValidLink(msg.link)) errors[`${at}.link`] = "Адреса сторінки сайту (напр. /delivery) або посилання https://";
    if (msg.start && !isDay(msg.start)) errors[`${at}.start`] = "Невірна дата";
    if (msg.end && !isDay(msg.end)) errors[`${at}.end`] = "Невірна дата";
    if (msg.start && msg.end && isDay(msg.start) && isDay(msg.end) && msg.end < msg.start) errors[`${at}.end`] = "Кінець раніше за початок";
    return msg;
  });
  const fallback = str(tb.fallback, LIMITS.fallback);

  const enabled = fsIn.enabled === true;
  const from = Number(fsIn.from);
  const start = str(fsIn.start, 10);
  const end = str(fsIn.end, 10);
  if (!Number.isInteger(from) || from < 1 || from > LIMITS.from) errors["freeShipping.from"] = "Сума — ціле число від 1 до 1 000 000 ₴";
  if (start && !isDay(start)) errors["freeShipping.start"] = "Невірна дата";
  if (end && !isDay(end)) errors["freeShipping.end"] = "Невірна дата";
  if (start && end && isDay(start) && isDay(end) && end < start) errors["freeShipping.end"] = "Кінець раніше за початок";

  if (Object.keys(errors).length) return { errors };
  return { data: { topBar: { color: color!, messages, fallback }, freeShipping: { enabled, from, start, end } }, errors };
}

/**
 * Розбирає збережене в базі (JSON-рядок). Зіпсоване чи неповне — значення за замовчуванням,
 * щоб смужка й кошик ніколи не ламались через налаштування
 */
export function parsePromo(topBarJson: string | null, freeShippingJson: string | null): PromoSettings {
  const parse = (s: string | null) => {
    if (!s) return undefined;
    try {
      return JSON.parse(s);
    } catch {
      return undefined;
    }
  };
  const tb = parse(topBarJson);
  const fs = parse(freeShippingJson);
  const checked = validatePromo({ topBar: tb ?? DEFAULT_TOP_BAR, freeShipping: fs ?? DEFAULT_FREE_SHIPPING }).data;
  if (checked) return checked;
  // Одна з частин зіпсована — беремо справну, іншу за замовчуванням
  return {
    topBar: (tb && validatePromo({ topBar: tb, freeShipping: DEFAULT_FREE_SHIPPING }).data?.topBar) || DEFAULT_TOP_BAR,
    freeShipping: (fs && validatePromo({ topBar: DEFAULT_TOP_BAR, freeShipping: fs }).data?.freeShipping) || DEFAULT_FREE_SHIPPING,
  };
}
