import { describe, expect, it } from "vitest";
import {
  cartRecommendations,
  cartTotals,
  deliveryOptions,
  SHIPPING_BY_CARRIER,
  isDeliveryId,
  shippingLabel,
  paymentOptions,
  paymentTitle,
  promoCodes,
  resolveLines,
  dispatchText,
  shipmentPayment,
  shipments,
} from "../../app/components/cart-logic";
import { seedProducts, withDerived } from "../../app/components/catalog-data";

const products = seedProducts.map(withDerived);
const catalog = new Map(products.map((p) => [p.id, p]));

const byId = (id: string) => products.find((p) => p.id === id)!;
const cheap = products.filter((p) => p.inStock).sort((a, b) => a.price - b.price)[0];
const expensive = products.filter((p) => p.inStock && p.price >= 3000)[0];

describe("склади: окреме замовлення на кожен", () => {
  const [a, b, c] = products.filter((p) => p.inStock);
  const ranger = { ...a, shipFrom: "ranger" };
  const atlant = { ...b, shipFrom: "atlant", prepayOnly: true, novaPoshtaOnly: true, dispatchDays: 3 };
  const atlant2 = { ...c, shipFrom: "atlant", prepayOnly: true, novaPoshtaOnly: true, dispatchDays: 3 };

  it("групує за складом у порядку кошика; умови складу — на посилку", () => {
    const parts = shipments([
      { id: atlant.id, qty: 1, product: atlant },
      { id: ranger.id, qty: 2, product: ranger },
      { id: atlant2.id, qty: 1, product: atlant2 },
    ]);
    expect(parts.map((p) => [p.key, p.lines.map((l) => l.id)])).toEqual([
      ["atlant", [atlant.id, atlant2.id]],
      ["ranger", [ranger.id]],
    ]);
    expect(parts[0]).toMatchObject({ prepayOnly: true, novaPoshtaOnly: true, dispatchDays: 3 });
    expect(parts[1]).toMatchObject({ prepayOnly: false, novaPoshtaOnly: false, dispatchDays: 0 });
    // Власні товари (без постачальника) — один склад
    expect(shipments([{ id: a.id, qty: 1, product: a }, { id: b.id, qty: 1, product: b }])).toHaveLength(1);
  });

  it("накладений платіж для складу «лише передоплата» стає оплатою на рахунок", () => {
    expect(shipmentPayment({ prepayOnly: true }, "cod")).toBe("invoice");
    expect(shipmentPayment({ prepayOnly: false }, "cod")).toBe("cod");
    expect(shipmentPayment({ prepayOnly: true }, "invoice")).toBe("invoice");
  });

  it("строк відправки словами", () => {
    expect(dispatchText(3)).toBe("протягом 3 робочих днів після оплати");
    expect(dispatchText(1, false)).toBe("протягом 1 робочого дня після підтвердження");
    expect(dispatchText(21)).toBe("протягом 21 робочого дня після оплати");
  });
});

describe("resolveLines", () => {
  it("додає дані товару і відкидає невідомі id", () => {
    const lines = resolveLines([{ id: cheap.id, qty: 2 }, { id: "deleted-product", qty: 1 }], catalog);
    expect(lines).toHaveLength(1);
    expect(lines[0].product.name).toBe(cheap.name);
    expect(lines[0].qty).toBe(2);
  });
});

describe("доставка", () => {
  it("у кошику немає самовивозу — магазин працює лише онлайн", () => {
    expect(deliveryOptions.map((o) => o.id)).toEqual(["np-branch", "np-courier", "ukrposhta"]);
    expect(isDeliveryId("pickup")).toBe(false);
    expect(isDeliveryId("np-branch")).toBe(true);
  });

  it("ціни доставки немає — лише «за тарифами перевізника»", () => {
    expect(SHIPPING_BY_CARRIER).toBe("За тарифами перевізника");
    expect(shippingLabel(0, String)).toBe("За тарифами перевізника");
    // Старі замовлення з фіксованою ціною показують її як була
    expect(shippingLabel(70, (n) => `${n} ₴`)).toBe("70 ₴");
  });

  it("замовлення за акцією — «Безкоштовно (акція)»", () => {
    expect(shippingLabel(0, String, true)).toBe("Безкоштовно (акція)");
    expect(shippingLabel(0, String, false)).toBe("За тарифами перевізника");
  });
});

describe("акція: безкоштовна доставка від 5000 ₴", () => {
  const line = (price: number, qty = 1) => ({ id: cheap.id, qty, product: { ...cheap, price } });

  it("поки акція діє: від 5000 ₴ — безкоштовно, менше — скільки лишилось", () => {
    expect(cartTotals([line(5000)], "np-branch", undefined, 5000)).toMatchObject({ freeShipping: true, freeShippingLeft: 0, shipping: 0, total: 5000 });
    expect(cartTotals([line(2500, 2)], "np-branch", undefined, 5000).freeShipping).toBe(true);
    expect(cartTotals([line(4999.5)], "np-branch", undefined, 5000)).toMatchObject({ freeShipping: false, freeShippingLeft: 0.5 });
    expect(cartTotals([], "np-branch", undefined, 5000)).toMatchObject({ freeShipping: false, freeShippingLeft: 5000 });
  });

  it("поріг з адмінки: 3000 ₴ — від 3000 безкоштовно", () => {
    expect(cartTotals([line(3000)], "np-branch", undefined, 3000)).toMatchObject({ freeShipping: true, freeShippingLeft: 0 });
    expect(cartTotals([line(2000)], "np-branch", undefined, 3000)).toMatchObject({ freeShipping: false, freeShippingLeft: 1000 });
  });

  it("без акції — як раніше, навіть від 5000 ₴", () => {
    expect(cartTotals([line(9000)])).toMatchObject({ freeShipping: false, freeShippingLeft: null });
    expect(cartTotals([line(9000)], "ukrposhta", undefined, null).freeShipping).toBe(false);
  });
});

describe("cartTotals", () => {
  it("порожній кошик — усе нулі", () => {
    const t = cartTotals([]);
    expect(t).toMatchObject({ count: 0, subtotal: 0, shipping: 0, total: 0 });
  });

  it("рахує суму й кількість; доставка — за тарифом перевізника, у суму не входить", () => {
    for (const method of ["np-branch", "np-courier", "ukrposhta"] as const) {
      const t = cartTotals(resolveLines([{ id: cheap.id, qty: 2 }], catalog), method);
      expect(t.count).toBe(2);
      expect(t.subtotal).toBe(cheap.price * 2);
      expect(t.shipping).toBe(0);
      expect(t.total).toBe(t.subtotal);
    }
  });

  it("враховує економію за акційними цінами", () => {
    const sale = products.find((p) => p.oldPrice)!;
    const t = cartTotals(resolveLines([{ id: sale.id, qty: 3 }], catalog));
    expect(t.savings).toBe((sale.oldPrice! - sale.price) * 3);
  });

  it("застосовує промокод і ігнорує неіснуючий", () => {
    const lines = resolveLines([{ id: expensive.id, qty: 1 }], catalog);
    const withPromo = cartTotals(lines, "np-branch", "FAMILY10");
    expect(withPromo.promoDiscount).toBe(Math.round(expensive.price * 0.1));
    expect(withPromo.total).toBe(expensive.price - withPromo.promoDiscount);
    expect(cartTotals(lines, "np-branch", "FAKE").promoDiscount).toBe(0);
  });

  it("усі промокоди мають адекватний відсоток", () => {
    for (const p of Object.values(promoCodes)) {
      expect(p.percent).toBeGreaterThan(0);
      expect(p.percent).toBeLessThan(50);
    }
  });
});

describe("оплата", () => {
  it("покупцям доступні лише способи, які справді працюють", () => {
    // Оплата на рахунок або накладений платіж (картка онлайн і частинами — ще не підключені)
    expect(paymentOptions.map((p) => p.id)).toEqual(["invoice", "cod"]);
    // Готівкою чи карткою — вирішує покупець у відділенні, на сайті не обирає
    expect(paymentOptions.find((p) => p.id === "cod")!.text).toMatch(/готівкою або карткою/);
  });

  it("суми з копійками рахуються до копійки", () => {
    const product = { ...seedProducts[0], price: 1236.9, oldPrice: undefined };
    const totals = cartTotals([{ id: product.id, product, qty: 3 }], "np-branch");
    expect(totals.subtotal).toBe(3710.7);
    expect(totals.total).toBe(3710.7);
  });

  it("назви вимкнених способів лишаються для старих замовлень", () => {
    expect(paymentTitle("card")).toBe("Карткою онлайн");
    expect(paymentTitle("parts")).toBe("Оплата частинами");
    expect(paymentTitle("невідомий")).toBe("невідомий");
  });
});

describe("cartRecommendations", () => {
  it("не пропонує товари, які вже в кошику, і товари без наявності", () => {
    const tent = byId(cheap.id);
    const recs = cartRecommendations(products, resolveLines([{ id: tent.id, qty: 1 }], catalog));
    expect(recs).toHaveLength(4);
    expect(recs.some((p) => p.id === tent.id)).toBe(false);
    expect(recs.every((p) => p.inStock)).toBe(true);
  });

  it("спершу пропонує товари з інших категорій", () => {
    const tent = products.find((p) => p.category === "tents")!;
    const recs = cartRecommendations(products, resolveLines([{ id: tent.id, qty: 1 }], catalog));
    expect(recs[0].category).not.toBe("tents");
  });
});

describe("кількість у кошику", () => {
  it("звичайний товар — не більше залишку; «під замовлення» — до MAX_QTY; закінчився — 0", async () => {
    const { MAX_QTY, maxQtyFor } = await import("../../app/components/cart-logic");
    expect(maxQtyFor({ stock: 3 })).toBe(3);
    expect(maxQtyFor({ stock: 1, onRequest: true })).toBe(MAX_QTY);
    expect(maxQtyFor({ stock: 0, onRequest: true })).toBe(0);
    expect(maxQtyFor({ stock: 500 })).toBe(MAX_QTY);
  });
});
