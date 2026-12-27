import { SELLER } from "../lib/seller";
import { returnsInfoEnabled } from "./shop-config";

export const navLinks = [
  { label: "Каталог", href: "/catalog" },
  { label: "Хіти", href: "/hits" },
  { label: "Доставка і оплата", href: "/delivery" },
  { label: "Про нас", href: "/about" },
  { label: "Контакти", href: "/contacts" },
];

/** Контакти магазину (онлайн-магазин без фізичної адреси) */
export const contacts = {
  phone: "063 895 22 80",
  /** Міжнародний формат — для посилань tel: і мікророзмітки */
  phoneIntl: "+380638952280",
  phoneHref: "tel:+380638952280",
  email: "info@familycamping.pp.ua",
  emailHref: "mailto:info@familycamping.pp.ua",
  schedule: "Замовлення на сайті приймаємо цілодобово",
};

/**
 * Сторінки магазину в соцмережах (лише справжні — іконка без сторінки нікуди не веде).
 * YouTube додати сюди, коли з'явиться. Адреси — без міток «поділитися» (?igsh=, ?knvt=)
 */
export const socialLinks: { icon: "facebook" | "instagram" | "tiktok" | "youtube"; label: string; href: string }[] = [
  { icon: "instagram", label: "Instagram", href: "https://www.instagram.com/familycamping.ua/" },
  { icon: "facebook", label: "Facebook", href: "https://www.facebook.com/share/1D3RsQUZik/" },
  { icon: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@familycamping.tourism" },
];

/** Інформаційні сторінки — бічна навігація та футер */
export const infoLinks = [
  { label: "Про нас", href: "/about" },
  { label: "Контакти", href: "/contacts" },
  { label: "Доставка і оплата", href: "/delivery" },
  ...(returnsInfoEnabled() ? [{ label: "Обмін і повернення", href: "/returns" }] : []),
  { label: "Політика конфіденційності", href: "/privacy" },
  // Оферта — лише коли заповнено реквізити продавця (app/lib/seller.ts)
  ...(SELLER ? [{ label: "Публічна оферта", href: "/offer" }] : []),
];

