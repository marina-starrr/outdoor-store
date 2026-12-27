import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as adminOrders from "../../app/api/admin/orders/route";
import * as promoRoute from "../../app/api/admin/promo/route";
import * as register from "../../app/api/auth/register/route";
import * as orders from "../../app/api/orders/route";
import { seedProducts, withDerived, type Product } from "../../app/components/catalog-data";
import { insertProduct, loadCatalog } from "../../app/lib/server/catalog";
import { newOrderText } from "../../app/lib/server/telegram";
import { orderPlacedMail } from "../../app/lib/server/orders";
import { call, dbQuery, markEmailVerified, sessionCookie } from "./helpers";

/*
 * Акція: безкоштовна доставка для замовлень від 5000 ₴ (03.12.2026 – 03.01.2027).
 * Сервер вирішує за власним часом і сумою всього кошика; позначка — у кожному замовленні кошика
 */

const ADMIN_EMAIL = "free-shipping-owner@example.com";
process.env.ADMIN_EMAILS = ADMIN_EMAIL;
let admin = "";

const PROMO_DAY = new Date("2026-12-15T12:00:00+02:00");
const AFTER_PROMO = new Date("2027-01-04T00:00:01+02:00");

let ipSeq = 0;
const freshIp = () => `10.61.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
const base = seedProducts.map(withDerived).filter((p) => !p.hidden)[0];
const ids = { big: "fs-big-item", small: "fs-small-item", supplierItem: "fs-supplier-item" };

async function addProduct(id: string, price: number, supplierId?: string) {
  const p: Product = withDerived({ ...base, id, name: `Товар ${id}`, price, stock: 50, inStock: true, popularity: 950 });
  await insertProduct({ query: (text: string, params?: unknown[]) => dbQuery(text, params) } as never, p);
  if (supplierId) await dbQuery("update products set supplier_id = $2, supplier_sku = $1 where id = $1", [id, supplierId]);
}

beforeAll(async () => {
  await loadCatalog();
  const [s] = await dbQuery(
    "insert into suppliers (name, feed_url, cod_allowed, np_only, dispatch_days) values ('FsSupplier', 'https://fs.example/feed.xml', true, false, 0) returning id",
  );
  await addProduct(ids.big, 5000);
  await addProduct(ids.small, 3000);
  await addProduct(ids.supplierItem, 2500, s.id);
  admin = sessionCookie((await call(register.POST, { body: { firstName: "Власник", email: ADMIN_EMAIL, phone: "", password: "camping2026" } })).res);
  await markEmailVerified(ADMIN_EMAIL);
});
beforeEach(() => {
  process.env.MAIL_TRANSPORT = "log";
  // Лише годинник — база й таймери працюють як завжди
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  delete process.env.MAIL_TRANSPORT;
});

const place = (lines: { id: string; qty: number }[]) =>
  call(orders.POST, {
    body: {
      lines,
      contact: { firstName: "Оксана", lastName: "Акційна", phone: "+380 67 111 22 33", email: "oksana@example.com" },
      delivery: { method: "np-branch", city: "Полтава", branch: "3" },
      payment: "invoice",
      agreed: true,
    },
    ip: freshIp(),
  });

const flagInDb = async (number: string) => (await dbQuery("select free_shipping from orders where number = $1", [number]))[0].free_shipping;

describe("безкоштовна доставка від 5000 ₴", () => {
  it("під час акції замовлення на 5000 ₴ — безкоштовна доставка, позначка в базі, адмінці, листі й Telegram", async () => {
    vi.setSystemTime(PROMO_DAY);
    const r = await place([{ id: ids.big, qty: 1 }]);
    expect(r.status).toBe(200);
    const order = r.data.order;
    expect(order.total).toBe(5000);
    expect(order.delivery.freeShipping).toBe(true);
    expect(await flagInDb(order.number)).toBe(true);

    const list = await call(adminOrders.GET as never, { method: "GET", cookie: admin });
    const inAdmin = (list.data.orders as { number: string; delivery: { freeShipping?: boolean } }[]).find((o) => o.number === order.number);
    expect(inAdmin?.delivery.freeShipping).toBe(true);

    expect(orderPlacedMail(order, "oksana@example.com", true).text).toContain("безкоштовно (акція)");
    expect(newOrderText(order, true)).toContain("безкоштовно (акція)");
  });

  it("менше 5000 ₴ — за тарифами перевізника", async () => {
    vi.setSystemTime(PROMO_DAY);
    const r = await place([{ id: ids.small, qty: 1 }]);
    expect(r.status).toBe(200);
    expect(r.data.order.delivery.freeShipping).toBeUndefined();
    expect(await flagInDb(r.data.order.number)).toBe(false);
    expect(orderPlacedMail(r.data.order, "oksana@example.com", true).text).toContain("за тарифами перевізника");
  });

  it("кошик з двох складів: поріг — від суми кошика, безкоштовно для кожного замовлення", async () => {
    vi.setSystemTime(PROMO_DAY);
    const r = await place([{ id: ids.small, qty: 1 }, { id: ids.supplierItem, qty: 1 }]);
    expect(r.status).toBe(200);
    expect(r.data.orders).toHaveLength(2);
    for (const o of r.data.orders) {
      expect(o.total).toBeLessThan(5000);
      expect(o.delivery.freeShipping).toBe(true);
      expect(await flagInDb(o.number)).toBe(true);
    }
  });

  it("після 03.01.2027 акція не діє навіть від 5000 ₴", async () => {
    vi.setSystemTime(AFTER_PROMO);
    const r = await place([{ id: ids.big, qty: 2 }]);
    expect(r.status).toBe(200);
    expect(r.data.order.delivery.freeShipping).toBeUndefined();
    expect(await flagInDb(r.data.order.number)).toBe(false);
  });

  it("позначка акції не потрапляє в «останні дані доставки» покупця", async () => {
    vi.setSystemTime(PROMO_DAY);
    const rows = await dbQuery("select last_delivery from users where last_delivery is not null");
    for (const r of rows) expect(r.last_delivery.freeShipping).toBeUndefined();
  });
});

describe("умови акції з адмінки («Смужка й акції»)", () => {
  const savePromo = (freeShipping: object) =>
    call(promoRoute.PUT as never, {
      method: "PUT",
      cookie: admin,
      body: { topBar: { color: "auto", messages: [], fallback: "Доставка по всій Україні" }, freeShipping },
    });

  it("новий поріг і дати: сервер рахує за ними; після кінцевої дати — не діє", async () => {
    expect((await savePromo({ enabled: true, from: 3000, start: "2027-02-01", end: "2027-02-14" })).status).toBe(200);

    vi.setSystemTime(new Date("2027-02-05T12:00:00+02:00"));
    const during = await place([{ id: ids.small, qty: 1 }]);
    expect(during.data.order.total).toBe(3000);
    expect(during.data.order.delivery.freeShipping).toBe(true);

    vi.setSystemTime(new Date("2027-02-15T00:00:01+02:00"));
    const after = await place([{ id: ids.small, qty: 1 }]);
    expect(after.data.order.delivery.freeShipping).toBeUndefined();
  });

  it("вимкнена акція не діє навіть у межах дат", async () => {
    await savePromo({ enabled: false, from: 3000, start: "2027-02-01", end: "2027-02-14" });
    vi.setSystemTime(new Date("2027-02-05T12:00:00+02:00"));
    const r = await place([{ id: ids.big, qty: 1 }]);
    expect(r.data.order.delivery.freeShipping).toBeUndefined();
  });
});
