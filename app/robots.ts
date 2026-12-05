import type { MetadataRoute } from "next";
import { absoluteUrl, SITE_URL } from "./lib/site";

/*
 * Роботи SEO-сервісів і збирачі даних для ШІ: обходять тисячі сторінок товарів,
 * а кожне відкриття некешованої сторінки — це робота сервера Netlify (кредити Free-плану).
 * Покупців вони не приводять. Google, Bing і решта — дозволені
 */
const HEAVY_BOTS = [
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "BLEXBot",
  "DataForSeoBot",
  "SeekportBot",
  "serpstatbot",
  "Barkrowler",
  "PetalBot",
  "Bytespider",
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "Amazonbot",
  "meta-externalagent",
  "ImagesiftBot",
];

/**
 * /robots.txt. Службові сторінки (кошик, профіль, обране, порівняння)
 * закриті мета-тегом noindex — їх НЕ можна забороняти тут, інакше
 * пошукова система не побачить noindex. Забороняємо лише API та адмін-панель.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] },
      { userAgent: HEAVY_BOTS, disallow: "/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_URL,
  };
}
