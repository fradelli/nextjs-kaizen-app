import { describe, expect, it } from "vitest";

import {
  isNutritionCivilDate,
  nutritionToday,
  shiftNutritionCivilDate,
} from "./nutrition-civil-date";

describe("nutrition civil dates", () => {
  it("reads today in America/Sao_Paulo", () => {
    // 02:00 UTC is still the previous day in São Paulo.
    expect(nutritionToday(new Date("2026-12-22T02:00:00Z"))).toBe("2026-12-21");
    expect(nutritionToday(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });

  it("moves across months and years", () => {
    expect(shiftNutritionCivilDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftNutritionCivilDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("accepts only real dates", () => {
    expect(isNutritionCivilDate("2026-02-29")).toBe(false);
    expect(isNutritionCivilDate("2026-12-22")).toBe(true);
    expect(isNutritionCivilDate("22/12/2026")).toBe(false);
  });
});
