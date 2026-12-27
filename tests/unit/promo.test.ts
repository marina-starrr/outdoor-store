import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROMO,
  activeMessages,
  dayInRange,
  formatDay,
  freeShippingActive,
  isValidLink,
  kyivDay,
  parsePromo,
  textColorOn,
  validatePromo,
  type TopBar,
} from "../../app/lib/promo";

/* Київ узимку — UTC+2 */
const kyiv = (iso: string) => new Date(`${iso}+02:00`);

describe("дні за Києвом", () => {
  it("північ за Києвом — уже новий день, хоча в UTC ще попередній", () => {
    expect(kyivDay(kyiv("2027-01-04T00:00:01"))).toBe("2027-01-04");
    expect(kyivDay(kyiv("2027-01-03T23:59:59"))).toBe("2027-01-03");
  });

  it("межі включно; порожня межа — без обмеження", () => {
    expect(dayInRange("2027-01-03", "2026-12-03", "2027-01-03")).toBe(true);
    expect(dayInRange("2027-01-04", "2026-12-03", "2027-01-03")).toBe(false);
    expect(dayInRange("2026-12-02", "2026-12-03", "")).toBe(false);
    expect(dayInRange("2030-01-01", "", "")).toBe(true);
  });

  it("«3 січня», «3 січня 2027»", () => {
    expect(formatDay("2027-01-03")).toBe("3 січня");
    expect(formatDay("2026-12-31", true)).toBe("31 грудня 2026");
  });
});

describe("акція за замовчуванням — як була: 03.12.2026 – 03.01.2027 від 5000 ₴", () => {
  const fs = DEFAULT_PROMO.freeShipping;
  it("поріг 5000 ₴", () => expect(fs.from).toBe(5000));
  it("діє з першої хвилини 3 грудня до кінця 3 січня", () => {
    expect(freeShippingActive(fs, kyiv("2026-12-02T23:59:59"))).toBe(false);
    expect(freeShippingActive(fs, kyiv("2026-12-03T00:00:00"))).toBe(true);
    expect(freeShippingActive(fs, kyiv("2027-01-03T23:59:59"))).toBe(true);
    expect(freeShippingActive(fs, kyiv("2027-01-04T00:00:00"))).toBe(false);
  });
  it("вимкнена — не діє", () => expect(freeShippingActive({ ...fs, enabled: false }, kyiv("2026-12-15T12:00:00"))).toBe(false));
});

describe("написи смужки", () => {
  const bar: TopBar = {
    color: "auto",
    fallback: "Звичайний",
    messages: [
      { bold: "А", text: "грудень", link: "", start: "2026-12-01", end: "2026-12-31" },
      { bold: "", text: "завжди", link: "/hits", start: "", end: "" },
      { bold: "Б", text: "з лютого", link: "", start: "2027-02-01", end: "" },
    ],
  };
  it("показуються лише ті, що діють сьогодні", () => {
    expect(activeMessages(bar, kyiv("2026-12-15T12:00:00")).map((m) => m.text)).toEqual(["грудень", "завжди"]);
    expect(activeMessages(bar, kyiv("2027-01-15T12:00:00")).map((m) => m.text)).toEqual(["завжди"]);
    expect(activeMessages(bar, kyiv("2027-02-01T00:00:00")).map((m) => m.text)).toEqual(["завжди", "з лютого"]);
  });
});

describe("перевірка форми з адмінки", () => {
  const ok = { topBar: { ...DEFAULT_PROMO.topBar }, freeShipping: { ...DEFAULT_PROMO.freeShipping } };

  it("значення за замовчуванням проходять", () => {
    expect(validatePromo(ok).data).toEqual(DEFAULT_PROMO);
  });

  it("посилання: сторінки сайту й https; чужі схеми й «//» — ні", () => {
    for (const l of ["/delivery", "/catalog/tents?sort=price", "https://instagram.com/familycamping.ua"]) expect(isValidLink(l), l).toBe(true);
    for (const l of ["//evil.example", "javascript:alert(1)", "http://insecure.example", "delivery", "/a b"]) expect(isValidLink(l), l).toBe(false);
  });

  it("помилки — за полями форми", () => {
    const { data, errors } = validatePromo({
      topBar: {
        color: "pink",
        fallback: "",
        messages: [
          { bold: "", text: "  ", link: "javascript:alert(1)", start: "2027-02-10", end: "2027-02-01" },
          { bold: "Ок", text: "", link: "", start: "2027-13-40", end: "" },
        ],
      },
      freeShipping: { enabled: true, from: 0, start: "", end: "" },
    });
    expect(data).toBeUndefined();
    expect(Object.keys(errors).sort()).toEqual(
      [
        "topBar.color",
        "topBar.messages.0.text",
        "topBar.messages.0.link",
        "topBar.messages.0.end",
        "topBar.messages.1.start",
        "freeShipping.from",
      ].sort(),
    );
  });

  it("не більше 6 написів", () => {
    const messages = Array.from({ length: 7 }, () => ({ bold: "", text: "т", link: "", start: "", end: "" }));
    expect(validatePromo({ ...ok, topBar: { ...ok.topBar, messages } }).errors["topBar.messages"]).toBeTruthy();
  });

  it("зайві пробіли прибираються, довгий текст обрізається", () => {
    const messages = [{ bold: "  Акція  ", text: "x".repeat(500), link: "", start: "", end: "" }];
    const data = validatePromo({ ...ok, topBar: { ...ok.topBar, messages } }).data!;
    expect(data.topBar.messages[0].bold).toBe("Акція");
    expect(data.topBar.messages[0].text).toHaveLength(160);
  });
});

describe("збережене в базі", () => {
  it("нічого не збережено — за замовчуванням", () => expect(parsePromo(null, null)).toEqual(DEFAULT_PROMO));
  it("зіпсований JSON чи неправильні значення — за замовчуванням, справна частина лишається", () => {
    const fs = JSON.stringify({ enabled: true, from: 3000, start: "", end: "" });
    expect(parsePromo("{не json", fs)).toEqual({ topBar: DEFAULT_PROMO.topBar, freeShipping: { enabled: true, from: 3000, start: "", end: "" } });
    expect(parsePromo(JSON.stringify({ color: "pink" }), null)).toEqual(DEFAULT_PROMO);
  });
});

describe("свій колір смужки з палітри", () => {
  const ok = { topBar: { ...DEFAULT_PROMO.topBar }, freeShipping: { ...DEFAULT_PROMO.freeShipping } };
  it("будь-який #rrggbb приймається (великі літери — до малих); інше — помилка", () => {
    expect(validatePromo({ ...ok, topBar: { ...ok.topBar, color: "#7C3AED" } }).data?.topBar.color).toBe("#7c3aed");
    for (const color of ["#fff", "red; background:url(x)", "#12345g", "rgb(1,2,3)"])
      expect(validatePromo({ ...ok, topBar: { ...ok.topBar, color } }).errors["topBar.color"], color).toBeTruthy();
  });
  it("текст: білий на темному, темний на світлому", () => {
    expect(textColorOn("#082c45")).toBe("#ffffff");
    expect(textColorOn("#7c3aed")).toBe("#ffffff");
    expect(textColorOn("#ffd51f")).toBe("#082c45");
    expect(textColorOn("#ffd0e0")).toBe("#082c45");
  });
});
