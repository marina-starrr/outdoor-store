import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import OfferContent, { OFFER_EDITION, offerSections } from "../../app/components/OfferContent";
import { paymentOptions } from "../../app/components/cart-logic";
import { contacts } from "../../app/components/data";
import { SELLER, sellerCodeLabel, sellerTitle, type Seller } from "../../app/lib/seller";

/*
 * Публічна оферта — текст договору власника (редакція від 29.11.2026) з його
 * реквізитами. Перевіряємо, що реквізити справжні й ті самі, що в договорі,
 * і що умови в оферті не розходяться з тим, що пропонує сайт.
 */

const render = (seller: Seller) => renderToStaticMarkup(createElement(OfferContent, { seller }));

describe("публічна оферта", () => {
  it("реквізити продавця — з договору власника", () => {
    expect(SELLER).toMatchObject({
      kind: "fop",
      name: "Денісов Олександр Васильович",
      code: "3008816430",
      address: "12402, Житомирська обл., Житомирський р-н, с. Оліївка, вул. Рихліка Євгена, буд. 11а, корп. 3, кв. 112",
    });
    expect(sellerTitle(SELLER!)).toBe("ФОП Денісов Олександр Васильович");
    expect(sellerCodeLabel(SELLER!)).toBe("РНОКПП");
    expect(OFFER_EDITION).toBe("29 листопада 2026");
  });

  it("розділ 9: реквізити й контакти — ті самі, що на сайті й у договорі", () => {
    const html = render(SELLER!);
    expect(html).toContain("ФОП Денісов Олександр Васильович");
    expect(html).toContain("3008816430");
    expect(html).toContain("с. Оліївка, вул. Рихліка Євгена, буд. 11а, корп. 3, кв. 112");
    // Телефон у договорі — +38 (063) 895-22-80: має збігатися з телефоном на сайті
    expect(contacts.phoneIntl).toBe("+380638952280");
    expect(html).toContain(contacts.phone);
    expect(html).toContain("info@familycamping.pp.ua");
    expect(html).not.toContain("@gmail.com");
  });

  it("умови оферти збігаються з сайтом: оплата, відправка до 14:00, склад партнера, повернення 14 днів", () => {
    const html = render(SELLER!);
    // Ті самі способи оплати, що в кошику
    expect(paymentOptions.map((o) => o.id).sort()).toEqual(["cod", "invoice"]);
    expect(html).toContain("оплата на рахунок");
    expect(html).toContain("накладений платіж");
    expect(html).toContain("готівкою або карткою");
    expect(html).toContain("Товар бронюється на 3 календарні дні");
    expect(html).toContain("Замовлення, оформлені до 14:00 у робочі дні, відправляються того ж дня");
    expect(html).toContain("Товари зі складу партнера:");
    expect(html).toContain("за тарифами перевізника");
    expect(html).toContain("14 (чотирнадцяти) календарних днів");
    // Оплати карткою онлайн на сайті немає — оферта її й не обіцяє
    expect(html).not.toContain("Карткою онлайн");
  });

  it("зміст посилається на кожен з 9 розділів", () => {
    const html = render(SELLER!);
    expect(offerSections()).toHaveLength(9);
    for (const s of offerSections()) {
      expect(html).toContain(`href="#${s.id}"`);
      expect(html).toContain(`id="${s.id}"`);
    }
  });
});
