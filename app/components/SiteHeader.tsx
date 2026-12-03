"use client";

import Link from "./NavLink";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./Auth";
import { useCart } from "./Cart";
import { useLists } from "./Lists";
import { useNotifications } from "./Notifications";
import Icon, { type IconName } from "./Icon";
import { navLinks } from "./data";
import HeaderSearch from "./HeaderSearch";
import { FREE_SHIPPING_DATES, FREE_SHIPPING_FROM } from "./shop-config";

const PROMO_TEXT = `БЕЗКОШТОВНА ДОСТАВКА! З ${FREE_SHIPPING_DATES} на суму від ${FREE_SHIPPING_FROM} грн`;
import { useFreeShippingPromo } from "./free-shipping";
import { FirSprig, HangingBaubles, MiniSprig, SantaHat, useHolidaySeason } from "./HolidayDecor";

export function BrandLogo({ size = "sm" }: { size?: "sm" | "lg" }) {
  const box =
    size === "lg" ? "h-12 w-12 rounded-[15px]" : "h-11 w-11 rounded-[14px]";
  return (
    <span
      className={`grid ${box} place-items-center bg-[#ffff00] transition-transform group-hover:-rotate-3`}
    >
      <span className="brand-mark h-7 w-7" aria-hidden="true" />
    </span>
  );
}

/*
 * Шапка — темно-синя #082c45, як шапка адмін-панелі (рішення власниці 03.12;
 * до того — графітова). Футер лишається графітовим. Кнопки-іконки — білі контурні кола
 */
const HEADER_BG = "bg-[#082c45]";
const HEADER_BUTTON = "border-2 border-white/85 text-white transition hover:border-[#ffd51f] hover:text-[#ffd51f]";
const HEADER_ACTIVE = "ring-2 ring-[#ffd51f] ring-offset-2 ring-offset-[#082c45]";

function HeaderIconLink({
  href,
  icon,
  count,
  label,
  active,
  className = "grid",
}: {
  href: string;
  icon: IconName;
  count: number;
  label: string;
  active: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label.split(",")[0]}
      className={`relative ${className} h-11 w-11 shrink-0 place-items-center rounded-full ${HEADER_BUTTON} ${active ? HEADER_ACTIVE : ""}`}
    >
      <Icon name={icon} className="h-[22px] w-[22px]" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#ffd51f] px-1 text-[10px] font-black text-[#082c45]">
          {count}
        </span>
      )}
    </Link>
  );
}

type SiteHeaderProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onSearchFocus?: () => void;
  /** Enter у полі пошуку (напр. перехід до каталогу з результатами) */
  onSearchSubmit?: (query: string) => void;
};

export default function SiteHeader({
  query,
  onQueryChange,
  onSearchFocus,
  onSearchSubmit,
}: SiteHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Escape закриває мобільне меню і повертає фокус на кнопку меню
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const { count, openCart } = useCart();
  const { user } = useAuth();
  const { favorites, compare } = useLists();
  const { unread } = useNotifications();
  const pathname = usePathname();
  const promo = useFreeShippingPromo();
  const holiday = useHolidaySeason();

  return (
    <>
      {/* Під час акції — про безкоштовну доставку, після 03.01 — знову звичайний напис (само, без деплою) */}
      {promo ? (
        // Червона смуга з «в'язаним» новорічним візерунком і бігучим рядком (globals.css → .promo-bar)
        <Link href="/delivery" data-testid="promo-bar" className="promo-bar">
          <span className="sr-only">{PROMO_TEXT}</span>
          {holiday && <FirSprig />}
          {holiday && <FirSprig flip />}
          {/* Дві однакові половини: стрічка зсувається на половину — і рух безшовний */}
          <span className="promo-marquee" aria-hidden="true">
            <span className="promo-marquee-track">
              {[0, 1].map((half) => (
                <span key={half} className="promo-marquee-half">
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className="promo-marquee-item">
                      <span className="promo-sep" data-testid="promo-sep">
                        <MiniSprig />
                        <span className="promo-flake">❄</span>
                        <MiniSprig flip />
                      </span>
                      <b>БЕЗКОШТОВНА ДОСТАВКА!</b> З {FREE_SHIPPING_DATES} на суму від {FREE_SHIPPING_FROM} грн
                    </span>
                  ))}
                </span>
              ))}
            </span>
          </span>
          {/* Для тих, хто вимкнув анімації в системі, — нерухомий напис */}
          <span className="promo-static" aria-hidden="true">
            <b>БЕЗКОШТОВНА ДОСТАВКА!</b> З {FREE_SHIPPING_DATES} на суму від {FREE_SHIPPING_FROM} грн
          </span>
        </Link>
      ) : (
        <div className="bg-[#067eb7] px-5 py-2.5 text-center text-xs font-bold tracking-wide text-white sm:text-sm">
          Доставка по всій Україні Новою поштою та Укрпоштою
        </div>
      )}

      <header className={`sticky top-0 z-50 border-b border-white/15 ${HEADER_BG} text-white`}>
        <div className={`mx-auto flex max-w-[1440px] items-center gap-2 ${HEADER_BG} px-4 py-4 min-[400px]:gap-2.5 min-[400px]:px-5 sm:gap-4 lg:px-8 xl:gap-5`}>
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2 min-[400px]:gap-2.5"
            aria-label="На головну"
          >
            <span className="relative">
              <BrandLogo />
              {holiday && <SantaHat className="absolute -left-2.5 -top-3.5 h-6 w-[30px] -rotate-[20deg]" />}
            </span>
            <span className="text-[13px] font-extrabold leading-[1.05] text-white min-[400px]:text-[15px]">
              family
              <span className="block text-[#33b8ff]">camping</span>
            </span>
          </Link>

          <nav
            className="ml-5 hidden items-center gap-7 text-sm font-bold xl:flex"
            aria-label="Головна навігація"
          >
            {navLinks.map((link) => {
              const active =
                link.href === pathname ||
                (link.href.startsWith("/") &&
                  !link.href.includes("#") &&
                  pathname.startsWith(`${link.href}/`));
              return (
                <Link
                  key={link.href}
                  className={`nav-link ${active ? "!text-[#ffd51f]" : ""}`}
                  aria-current={active ? "page" : undefined}
                  href={link.href}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="relative ml-auto hidden max-w-md flex-1 md:block">
            <HeaderSearch query={query} onQueryChange={onQueryChange} onFocus={onSearchFocus} onSubmit={onSearchSubmit} />
          </div>

          <Link
            href="/account"
            aria-label={user ? `Профіль: ${user.firstName}` : "Увійти в акаунт"}
            title={user ? `${user.firstName} ${user.lastName}`.trim() : "Увійти"}
            className={`relative ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full transition md:ml-0 ${
              user
                ? "bg-[#ffd51f] text-[15px] font-black text-[#082c45] hover:bg-[#ffe044]"
                : HEADER_BUTTON
            } ${pathname === "/account" ? HEADER_ACTIVE : ""}`}
          >
            {user ? (
              user.firstName.charAt(0).toUpperCase()
            ) : (
              <Icon name="user" className="h-[22px] w-[22px]" />
            )}
            {/* На телефоні дзвіночка немає (не вміщується) — нові сповіщення позначаємо крапкою на профілі */}
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#082c45] bg-[#e5484d] sm:hidden" aria-hidden="true" />
            )}
          </Link>

          {user && (
            <HeaderIconLink
              href="/notifications"
              icon="bell"
              count={unread}
              label={`Сповіщення, нових: ${unread}`}
              active={pathname === "/notifications"}
              className="hidden sm:grid"
            />
          )}

          {compare.length > 0 && (
            <HeaderIconLink
              href="/compare"
              icon="compare"
              count={compare.length}
              label={`Порівняння, товарів: ${compare.length}`}
              active={pathname === "/compare"}
              className="hidden sm:grid"
            />
          )}
          {/* «Де моє замовлення?» — статус за номером і телефоном. На вузькому телефоні місця немає — там пункт у меню */}
          <HeaderIconLink
            href="/orders/track"
            icon="package"
            count={0}
            label="Де моє замовлення?"
            active={pathname === "/orders/track"}
            className="hidden sm:grid"
          />
          <HeaderIconLink
            href="/favorites"
            icon="heart"
            count={favorites.length}
            label={`Обране, товарів: ${favorites.length}`}
            active={pathname === "/favorites"}
          />

          <button
            onClick={() =>
              pathname === "/cart"
                ? window.scrollTo({ top: 0, behavior: "smooth" })
                : openCart()
            }
            className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full ${HEADER_BUTTON}`}
            aria-label={`Кошик, товарів: ${count}`}
            aria-haspopup="dialog"
          >
            <Icon name="cart" className="h-6 w-6" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#ffd51f] px-1 text-[10px] font-black text-[#082c45]">
                {count}
              </span>
            )}
          </button>
          <button
            ref={menuButton}
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/25 xl:hidden"
            aria-label={menuOpen ? "Закрити меню" : "Відкрити меню"}
            aria-expanded={menuOpen}
          >
            <Icon name={menuOpen ? "close" : "menu"} className="h-6 w-6" />
          </button>
        </div>

        {/* Кульки звисають із нижнього краю шапки (над відкритим меню — ні) */}
        {holiday && !menuOpen && <HangingBaubles />}

        {menuOpen && (
          <div className="border-t border-white/10 bg-white px-5 py-5 text-[#082c45] xl:hidden">
            <div className="mb-5 md:hidden">
              <HeaderSearch variant="mobile" query={query} onQueryChange={onQueryChange} onFocus={onSearchFocus} onSubmit={onSearchSubmit && ((q) => { setMenuOpen(false); onSearchSubmit(q); })} />
            </div>
            <nav className="grid gap-1 font-bold">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-3 hover:bg-sky-50"
                  href={link.href}
                >
                  {link.label}
                </Link>
              ))}
              <div className="my-2 h-px bg-sky-100" />
              {[
                { href: "/orders/track", label: "Де моє замовлення?", icon: "package" as const, count: 0 },
                ...(user ? [{ href: "/notifications", label: "Сповіщення", icon: "bell" as const, count: unread }] : []),
                { href: "/favorites", label: "Обране", icon: "heart" as const, count: favorites.length },
                { href: "/compare", label: "Порівняння", icon: "compare" as const, count: compare.length },
                { href: "/account", label: user ? "Мій профіль" : "Увійти", icon: "user" as const, count: 0 },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-sky-50"
                >
                  <Icon name={item.icon} className="h-5 w-5 text-[#067eb7]" />
                  {item.label}
                  {item.count > 0 && (
                    <span className="ml-auto rounded-full bg-[#ffd51f] px-2 py-0.5 text-xs font-black">{item.count}</span>
                  )}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
