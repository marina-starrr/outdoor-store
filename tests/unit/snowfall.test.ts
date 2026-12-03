import { describe, expect, it } from "vitest";
import { SNOWFLAKES } from "../../app/components/HolidayDecor";

/* Сніг на банері головної: сніжинки не повинні падати парами (2026-12-03 падали — лінійна формула) */

describe("сніг на головній", () => {
  it("жодні дві сніжинки не падають разом (поруч, з однаковою швидкістю й у ту саму мить)", () => {
    const phase = (f: (typeof SNOWFLAKES)[number]) => (((-f.delay / f.duration) % 1) + 1) % 1;
    for (let a = 0; a < SNOWFLAKES.length; a++)
      for (let b = a + 1; b < SNOWFLAKES.length; b++) {
        const [x, y] = [SNOWFLAKES[a], SNOWFLAKES[b]];
        const together =
          Math.abs(x.left - y.left) < 4 && Math.abs(x.duration - y.duration) < 1 && Math.abs(phase(x) - phase(y)) < 0.08;
        expect(together, `сніжинки ${a} і ${b}`).toBe(false);
      }
  });

  it("рівномірно по всій ширині банера", () => {
    const lefts = SNOWFLAKES.map((f) => f.left);
    expect(Math.min(...lefts)).toBeLessThan(5);
    expect(Math.max(...lefts)).toBeGreaterThan(95);
    for (let q = 0; q < 4; q++) expect(lefts.filter((l) => l >= q * 25 && l < (q + 1) * 25)).toHaveLength(10);
  });
});
