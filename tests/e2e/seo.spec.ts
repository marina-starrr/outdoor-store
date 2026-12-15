import { expect, test } from "@playwright/test";

test.describe("SEO", () => {
  test("robots.txt дозволяє сайт і вказує на sitemap", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain("Allow: /");
    expect(text).toContain("Disallow: /api/");
    // Важкі SEO/ШІ-роботи — заборонені (кредити Netlify); Google — ні
    expect(text).toMatch(/User-Agent: AhrefsBot[\s\S]*?Disallow: \/\n/);
    expect(text).not.toMatch(/Googlebot/i);
    expect(text).toContain("Disallow: /admin");
    expect(text).toMatch(/Sitemap: .*\/sitemap\.xml/);
  });

  test("sitemap.xml містить головну, категорії, товари й інформаційні сторінки, без службових", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(locs).toEqual(expect.arrayContaining(["/", "/catalog", "/hits", "/catalog/tents", "/catalog/tents/np3", "/delivery", "/privacy"]));
    expect(locs.length).toBeGreaterThan(60);
    for (const hidden of ["/cart", "/account", "/favorites", "/compare", "/admin"]) expect(locs).not.toContain(hidden);
    expect(xml).toContain("<image:loc>");
  });

  test("невідомі товари й категорії повертають справжній 404", async ({ request }) => {
    expect((await request.get("/catalog/tents/no-such-tent")).status()).toBe(404);
    expect((await request.get("/catalog/no-such-category")).status()).toBe(404);
    expect((await request.get("/catalog/tents/np3/extra")).status()).toBe(404);
    expect((await request.get("/catalog/tents/np3")).status()).toBe(200);
  });

  test("сторінка 404 у стилі сайту з пошуком", async ({ page }) => {
    await page.goto("/catalog/tents/no-such-tent");
    await expect(page.locator("h1")).toHaveText("Сторінку не знайдено");
    await page.locator("#nf-search").fill("намет");
    await page.getByRole("button", { name: "Знайти" }).click();
    await expect(page).toHaveURL(/\/catalog\?q=/);
  });

  test("мета-теги товару: заголовок, опис, canonical, Open Graph, мікророзмітка", async ({ page }) => {
    await page.goto("/catalog/tents/np3");
    await expect(page).toHaveTitle("Намет Nature Peak 3 — Family Camping");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/catalog\/tents\/np3$/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\//);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = ld.flatMap((s) => [JSON.parse(s)].flat().map((x: { "@type": string }) => x["@type"]));
    expect(types).toEqual(expect.arrayContaining(["Product", "BreadcrumbList"]));

    // Зауваження Search Console: категорія лише з довідника Google (не передаємо), доставка — по Україні
    const product = ld.flatMap((s) => [JSON.parse(s)].flat()).find((x) => x["@type"] === "Product");
    expect(product.category).toBeUndefined();
    // Умови повернення для Google — з оферти: 14 днів поштою, зворотна доставка за рахунок покупця
    expect(product.offers.hasMerchantReturnPolicy).toMatchObject({
      "@type": "MerchantReturnPolicy",
      applicableCountry: "UA",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    });
    expect(product.offers.shippingDetails).toMatchObject({
      "@type": "OfferShippingDetails",
      shippingDestination: { addressCountry: "UA" },
      deliveryTime: { handlingTime: { maxValue: 1, unitCode: "DAY" }, transitTime: { minValue: 1, maxValue: 5, unitCode: "DAY" } },
    });
  });

  test("категорія має власний текст «як обрати» — уже в HTML (його бачить Google без JavaScript)", async ({ page, request }) => {
    const html = await (await request.get("/catalog/tents")).text();
    expect(html).toContain("Як обрати намет для сімейного відпочинку");
    await page.goto("/catalog/tents");
    await expect(page.getByTestId("category-about").getByRole("heading", { level: 2 })).toHaveText("Як обрати намет для сімейного відпочинку");
  });

  test("сторінки з фільтрами мають canonical без параметрів", async ({ page }) => {
    await page.goto("/catalog/tents?brand=Tramp&sort=cheap");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/catalog\/tents$/);
  });

  test("службові сторінки закриті від індексації", async ({ page }) => {
    for (const path of ["/cart", "/account", "/favorites", "/compare", "/admin"]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]').first(), path).toHaveAttribute("content", /noindex/);
    }
  });

  test("заголовки безпеки: CSP, HSTS, заборона вбудовування в чужі сайти", async ({ request }) => {
    for (const path of ["/", "/catalog/tents/np3", "/api/auth/me"]) {
      const h = (await request.get(path)).headers();
      expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
      expect(h["content-security-policy"]).toContain("object-src 'none'");
      expect(h["strict-transport-security"]).toContain("max-age=63072000");
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      // Статистика Cloudflare Web Analytics дозволена (скрипт і надсилання даних)
      expect(h["content-security-policy"]).toMatch(/script-src [^;]*https:\/\/static\.cloudflareinsights\.com/);
      expect(h["content-security-policy"]).toMatch(/connect-src [^;]*https:\/\/cloudflareinsights\.com/);
      // Umami Cloud — унікальні відвідувачі
      expect(h["content-security-policy"]).toMatch(/script-src [^;]*https:\/\/cloud\.umami\.is/);
      expect(h["content-security-policy"]).toMatch(/connect-src [^;]*https:\/\/gateway\.umami\.is/);
    }
  });

  test("статистика відвідувань не вмикається поза справжнім доменом", async ({ page }) => {
    const beacon: string[] = [];
    page.on("request", (r) => /cloudflareinsights\.com|umami\.is/.test(r.url()) && beacon.push(r.url()));
    await page.goto("/");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator('script[src*="cloudflareinsights"], script[src*="umami"]')).toHaveCount(0);
    expect(beacon).toEqual([]);
  });

  test("CSP не ламає сторінку: без порушень політики в консолі", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text());
    });
    await page.goto("/catalog/tents/np3");
    await page.getByRole("button", { name: "Додати в кошик" }).first().click();
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
  });

  test("оферта: сторінка з текстом договору, реквізити у футері, посилання при оформленні й у sitemap", async ({ page, request }) => {
    expect((await request.get("/offer")).status()).toBe(200);
    await page.goto("/offer");
    await expect(page.locator("main")).toContainText("Редакція від «29» листопада 2026 року");
    await expect(page.locator("#seller")).toContainText("ФОП Денісов Олександр Васильович");
    await expect(page.locator("#seller")).toContainText("с. Оліївка");
    // Реквізити продавця у футері (Закон «Про електронну комерцію»)
    await expect(page.getByTestId("seller")).toContainText("РНОКПП 3008816430");
    // У футері двічі: у колонці «Покупцям» і в нижній смужці поруч з реквізитами
    const offerLinks = page.locator("footer").getByRole("link", { name: "Публічна оферта" });
    await expect(offerLinks).toHaveCount(2);
    for (const link of await offerLinks.all()) await expect(link).toHaveAttribute("href", "/offer");
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/offer");
  });

  test("головна: ціни «від … ₴» у категоріях — з каталогу", async ({ page }) => {
    await page.goto("/");
    const prices = await page.locator(".category-price").allTextContents();
    // ≥ 4: паралельний categories.spec може тимчасово додати свою категорію «на головній»
    expect(prices.length).toBeGreaterThanOrEqual(4);
    for (const p of prices) expect(p).toMatch(/^від \d[\d\s ]* ₴$/);
  });

  test("головна: власний заголовок і мікророзмітка магазину з пошуком", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Family Camping — магазин туристичного спорядження/);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join(" ");
    expect(ld).toContain('"OnlineStore"');
    expect(ld).toContain('"SearchAction"');
  });
});
