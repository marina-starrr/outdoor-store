import { describe, expect, it } from "vitest";
import { formatPrice } from "../../app/components/catalog-data";
import { FREE_SHIPPING_FROM, freeShippingActive, holidaySeason, isNonReturnable, returnsInfoEnabled, shipDay } from "../../app/components/shop-config";

/* Київ узимку — UTC+2: 14:00 за Києвом = 12:00 UTC */
const kyiv = (iso: string) => new Date(`${iso}+02:00`);

describe("акція «безкоштовна доставка»: 03.12.2026 – 03.01.2027 включно, за Києвом", () => {
  it("поріг — 5000 ₴", () => expect(FREE_SHIPPING_FROM).toBe(5000));

  it("діє з першої хвилини 3 грудня до кінця 3 січня", () => {
    expect(freeShippingActive(kyiv("2026-12-02T23:59:59"))).toBe(false);
    expect(freeShippingActive(kyiv("2026-12-03T00:00:00"))).toBe(true);
    expect(freeShippingActive(kyiv("2026-12-31T23:00:00"))).toBe(true);
    expect(freeShippingActive(kyiv("2027-01-03T23:59:59"))).toBe(true);
    expect(freeShippingActive(kyiv("2027-01-04T00:00:00"))).toBe(false);
  });
});

describe("новорічні прикраси: 03.12.2026 – 14.01.2027 включно", () => {
  it("з'являються 3 грудня й зникають після Старого Нового року", () => {
    expect(holidaySeason(kyiv("2026-12-02T23:59:59"))).toBe(false);
    expect(holidaySeason(kyiv("2026-12-03T00:00:00"))).toBe(true);
    expect(holidaySeason(kyiv("2027-01-10T12:00:00"))).toBe(true);
    expect(holidaySeason(kyiv("2027-01-14T23:59:59"))).toBe(true);
    expect(holidaySeason(kyiv("2027-01-15T00:00:00"))).toBe(false);
  });
});

describe("коли відправимо: будні до 14:00 — сьогодні", () => {
  it("будній день до 14:00 — сьогодні", () => {
    expect(shipDay(kyiv("2026-11-23T09:00:00"))).toBe("сьогодні"); // понеділок
    expect(shipDay(kyiv("2026-11-27T13:59:00"))).toBe("сьогодні"); // п'ятниця
  });

  it("будній день після 14:00 — завтра, а в п'ятницю — в понеділок", () => {
    expect(shipDay(kyiv("2026-11-23T14:00:00"))).toBe("завтра");
    expect(shipDay(kyiv("2026-11-26T22:30:00"))).toBe("завтра"); // четвер
    expect(shipDay(kyiv("2026-11-27T14:05:00"))).toBe("в понеділок");
  });

  it("вихідні — в понеділок (неділя — «завтра»)", () => {
    expect(shipDay(kyiv("2026-11-28T10:00:00"))).toBe("в понеділок"); // субота
    expect(shipDay(kyiv("2026-11-29T10:00:00"))).toBe("завтра"); // неділя
  });

  it("рахує за київським часом, а не за часом сервера", () => {
    // 12:30 UTC = 14:30 за Києвом — уже після межі
    expect(shipDay(new Date("2026-11-23T12:30:00Z"))).toBe("завтра");
    expect(shipDay(new Date("2026-11-23T11:30:00Z"))).toBe("сьогодні");
  });
});

describe("ціни з копійками", () => {
  it("цілі — без копійок, не цілі — з копійками через кому", () => {
    expect(formatPrice(1237)).toBe("1 237 ₴");
    expect(formatPrice(1236.9)).toBe("1 236,90 ₴");
    expect(formatPrice(437.5)).toBe("437,50 ₴");
    expect(formatPrice(1236.9 * 3)).toBe("3 710,70 ₴");
    expect(formatPrice(12500)).toBe("12 500 ₴");
  });
});

describe("обмін і повернення", () => {
  it("за замовчуванням показується (умови з оферти); NEXT_PUBLIC_RETURNS=0 — сховати", () => {
    const saved = process.env.NEXT_PUBLIC_RETURNS;
    try {
      delete process.env.NEXT_PUBLIC_RETURNS;
      expect(returnsInfoEnabled()).toBe(true);
      process.env.NEXT_PUBLIC_RETURNS = "0";
      expect(returnsInfoEnabled()).toBe(false);
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_RETURNS;
      else process.env.NEXT_PUBLIC_RETURNS = saved;
    }
  });

  it("не повертаються як товар належної якості: білизна, шкарпетки, рукавички, аерозолі (оферта, п. 6.2)", () => {
    for (const name of ["Термобілизна Ranger Active (L)", "Шкарпетки термо FR (бамбук) р.39-41", "Перчатки флісові Ranger піксель", "Газовий балон 450 г", "Просочення для намету, спрей"])
      expect(isNonReturnable({ name }), name).toBe(true);
    for (const name of ["Намет Ranger Scout 3", "Браслет-репелент Ranger", "Шапка флісова Ranger олива 55-57", "Термос Ranger Expert 0,9 L"])
      expect(isNonReturnable({ name }), name).toBe(false);
  });
});
