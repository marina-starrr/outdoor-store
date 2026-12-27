"use client";

import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Link from "./NavLink";
import { activeMessages, isCustomColor, textColorOn, type TopBar as TopBarSettings, type TopBarColor, type TopBarMessage } from "../lib/promo";
import { BarHolly, MarqueeBranch, useHolidaySeason } from "./HolidayDecor";

/*
 * Смужка над шапкою сайту. Текст, кольори, посилання й дати — з адмінки («Смужка й акції»).
 * - Кілька написів, що діють сьогодні, біжать по черзі бігучим рядком;
 * - жоден не діє — звичайний напис (fallback) нерухомо; і його немає — смужки немає;
 * - колір «auto» — святковий червоний з «в'язаним» візерунком до кінця новорічного
 *   періоду (31.01), потім синій. Гілочки й ялинкові розділювачі — на червоному у свята;
 * - свій колір з палітри («#rrggbb») — суцільний фон, колір тексту підбирається сам.
 * Стилі — globals.css → .promo-bar.
 */

const subscribe = () => () => {};

/** Колір, яким смужка показується зараз */
export const resolveColor = (color: TopBarColor, holiday: boolean): Exclude<TopBarColor, "auto"> =>
  color === "auto" ? (holiday ? "red" : "blue") : color;

/** Скільки написів у половині бігучого рядка (мінімум): щоб стрічка заповнювала широкий екран */
const MIN_ITEMS = 6;

function MessageText({ m }: { m: TopBarMessage }) {
  return (
    <>
      {m.bold && <b>{m.bold}</b>}
      {m.bold && m.text ? " " : null}
      {m.text}
    </>
  );
}

/** Посилання на інший сайт — відкривається в новій вкладці */
const isExternal = (link: string) => /^https:\/\//i.test(link);

const plain = (m: TopBarMessage) => [m.bold, m.text].filter(Boolean).join(" ");

/**
 * now — для попереднього перегляду в адмінці (там час читати можна); на сайті — без нього:
 * дату перевіряє браузер (у серверному HTML — усі написи, як і раніше з акцією)
 */
export default function TopBar({ bar, now, preview = false }: { bar: TopBarSettings; now?: Date; preview?: boolean }) {
  const holidayNow = useHolidaySeason();
  // Рядок з номерами діючих написів («0,2»): масив щоразу новий, а знімок має бути незмінним
  const activeKey = useSyncExternalStore(
    subscribe,
    () =>
      activeMessages(bar, now)
        .map((m) => bar.messages.indexOf(m))
        .join(","),
    () => bar.messages.map((_, i) => i).join(","),
  );
  const holiday = holidayNow;
  const messages = activeKey ? activeKey.split(",").map((i) => bar.messages[Number(i)]) : [];
  const color = resolveColor(bar.color, holiday);
  const festive = color === "red" && holiday;

  if (!messages.length && !bar.fallback) return null;

  const custom = isCustomColor(color);
  const className = `promo-bar promo-${custom ? "custom" : color}`;
  // Свій колір: фон — змінна --promo-bg (від неї й плавні краї під гілочками), текст — контрастний
  const style = custom ? ({ "--promo-bg": color, color: textColorOn(color) } as CSSProperties) : undefined;
  const sprigs = festive && (
    <>
      <BarHolly />
      <BarHolly flip />
    </>
  );

  if (!messages.length) {
    return (
      <div data-testid="promo-bar" data-color={color} className={`${className} promo-plain`} style={style}>
        {sprigs}
        <span className="promo-static">{bar.fallback}</span>
      </div>
    );
  }

  const single = messages.length === 1 ? messages[0] : null;
  const reps = Math.ceil(MIN_ITEMS / messages.length);
  const items = Array.from({ length: reps }, () => messages).flat();
  // Швидкість однакова для короткого й довгого тексту: ~0,15 с на символ
  const chars = items.reduce((n, m) => n + plain(m).length + 6, 0);
  const speed = { animationDuration: `${Math.max(20, Math.round(chars * 0.15))}s` } as CSSProperties;

  const body: ReactNode = (
    <>
      {sprigs}
      {/* Для читачів екрана — кожен напис один раз (бігучий рядок для них прихований) */}
      <span className="sr-only">
        {messages.map((m, i) =>
          m.link && !single ? (
            <MessageLink key={i} m={m} preview={preview}>
              <MessageText m={m} />
            </MessageLink>
          ) : (
            <span key={i}>
              <MessageText m={m} />
              {". "}
            </span>
          ),
        )}
      </span>
      {/* Дві однакові половини: стрічка зсувається на половину — і рух безшовний */}
      <span className="promo-marquee" aria-hidden="true">
        <span className="promo-marquee-track" style={speed}>
          {[0, 1].map((half) => (
            <span key={half} className="promo-marquee-half">
              {items.map((m, i) => (
                <span key={i} className="promo-marquee-item" data-testid={half === 0 && i < messages.length ? "promo-message" : undefined}>
                  {festive ? <MarqueeBranch /> : <span className="promo-dot">•</span>}
                  {m.link && !single ? (
                    <MessageLink m={m} preview={preview} tabIndex={-1}>
                      <MessageText m={m} />
                    </MessageLink>
                  ) : (
                    <span>
                      <MessageText m={m} />
                    </span>
                  )}
                </span>
              ))}
            </span>
          ))}
        </span>
      </span>
      {/* Для тих, хто вимкнув анімації в системі, — нерухомий напис (усі через крапку) */}
      <span className="promo-static" aria-hidden="true">
        {messages.map((m, i) => (
          <span key={i}>
            {i > 0 && <span className="promo-dot"> • </span>}
            <MessageText m={m} />
          </span>
        ))}
      </span>
    </>
  );

  // Один напис з посиланням — уся смужка веде туди (як і раніше)
  if (single?.link && !preview) {
    const props = { "data-testid": "promo-bar", "data-color": color, className: `${className} promo-link`, style };
    return isExternal(single.link) ? (
      <a href={single.link} target="_blank" rel="noopener noreferrer" {...props}>
        {body}
      </a>
    ) : (
      <Link href={single.link} {...props}>
        {body}
      </Link>
    );
  }
  return (
    <div data-testid="promo-bar" data-color={color} className={className} style={style}>
      {body}
    </div>
  );
}

function MessageLink({ m, preview, tabIndex, children }: { m: TopBarMessage; preview: boolean; tabIndex?: number; children: ReactNode }) {
  // У попередньому перегляді в адмінці посилання не ведуть з форми
  if (preview) return <span className="promo-item-link">{children}</span>;
  if (isExternal(m.link))
    return (
      <a href={m.link} target="_blank" rel="noopener noreferrer" tabIndex={tabIndex} className="promo-item-link">
        {children}
      </a>
    );
  return (
    <Link href={m.link} tabIndex={tabIndex} className="promo-item-link">
      {children}
    </Link>
  );
}
