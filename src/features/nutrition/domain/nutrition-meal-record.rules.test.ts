import { describe, expect, it } from "vitest";

import type { NutritionEatenItem } from "./nutrition-day.types";
import {
  nutritionMealDescription,
  nutritionMealStatus,
  validateNutritionMealItems,
} from "./nutrition-meal-record.rules";

const plan = [
  { food: "pão", quantity: "1-2", unit: "fatia" },
  { food: "fruta", quantity: null, unit: null },
];
const eaten = (
  food: string,
  quantity: string | null,
  unit: string | null,
  more: Partial<NutritionEatenItem> = {},
) => ({
  food,
  quantity,
  unit,
  eaten: true,
  extra: false,
  ...more,
});

describe("nutrition meal record rules", () => {
  it("maps what was concluded to a status", () => {
    const asPlanned = [eaten("pão", "1-2", "fatia"), eaten("fruta", null, null)];
    expect(nutritionMealStatus(plan, asPlanned)).toBe("followed_plan");
    expect(nutritionMealStatus(plan, [asPlanned[0]!, { ...asPlanned[1]!, eaten: false }])).toBe(
      "followed_different",
    );
    expect(nutritionMealStatus(plan, [eaten("pão", "2", "fatia"), asPlanned[1]!])).toBe(
      "followed_different",
    );
    expect(
      nutritionMealStatus(plan, [...asPlanned, eaten("suco", "200", "ml", { extra: true })]),
    ).toBe("followed_different");
    expect(
      nutritionMealStatus(
        plan,
        asPlanned.map((item) => ({ ...item, eaten: false })),
      ),
    ).toBe("skipped");
  });

  it("describes only what was eaten, as recorded", () => {
    expect(
      nutritionMealDescription([
        eaten("pão", "2", "fatia"),
        eaten("fruta", null, null, { eaten: false }),
        eaten("suco", "0,3", "L", { extra: true }),
      ]),
    ).toBe("pão 2 fatia; suco 0,3 L");
    expect(
      nutritionMealDescription(Array.from({ length: 60 }, () => eaten("x".repeat(20), null, null)))
        .length,
    ).toBe(500);
  });

  it("accepts the plan foods in order and typed extras with g, ml, or L", () => {
    const base = [eaten("pão", "3", "fatia"), eaten("fruta", "1", null)];
    expect(validateNutritionMealItems(plan, base)).toBe(true);
    expect(
      validateNutritionMealItems(plan, [...base, eaten("suco", "1", "L", { extra: true })]),
    ).toBe(true);
    expect(validateNutritionMealItems(plan, [base[1]!, base[0]!])).toBe(false);
    expect(validateNutritionMealItems(plan, [base[0]!])).toBe(false);
    expect(validateNutritionMealItems(plan, [eaten("pão", "3", "g"), base[1]!])).toBe(false);
    expect(
      validateNutritionMealItems(plan, [...base, eaten("suco", "1", "xícara", { extra: true })]),
    ).toBe(false);
    expect(validateNutritionMealItems(plan, [...base, eaten(" ", "1", "g", { extra: true })])).toBe(
      false,
    );
    expect(
      validateNutritionMealItems(plan, [eaten("suco", "1", "g", { extra: true }), ...base]),
    ).toBe(false);
  });
});
