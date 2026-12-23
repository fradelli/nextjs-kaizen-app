import { describe, expect, it } from "vitest";

import {
  meetsNutritionPlanActivationMinimum,
  normalizeNutritionPlanComposition,
  standardNutritionMeals,
  validateNutritionPlanMealNames,
  nutritionPlanLimits,
  validateNutritionPlanComposition,
} from "./nutrition-plan-composition.rules";
import type { NutritionPlanComposition } from "./nutrition-plan-composition.types";

const plan: NutritionPlanComposition = {
  name: "  Semana comum ",
  dayTypes: [
    {
      id: "training_day",
      label: "Dia com treino",
      minimumKcal: null,
      maximumKcal: null,
      note: "  ",
      mealIds: ["breakfast"],
    },
  ],
  meals: [
    {
      id: "breakfast",
      label: "Café da manhã",
      defaultTime: "",
      required: true,
      note: null,
      options: [
        {
          id: "bread",
          label: "Pão e fruta",
          note: null,
          items: [
            { food: " pão integral ", quantity: "2", unit: " fatia " },
            { food: "mamão", quantity: " ", unit: null },
          ],
        },
      ],
    },
  ],
};

const valid = () => normalizeNutritionPlanComposition(plan);

describe("nutrition plan rules", () => {
  it("trims text and keeps blank optional values absent", () => {
    const normalized = valid();
    expect(normalized.name).toBe("Semana comum");
    expect(normalized.dayTypes[0]).toMatchObject({
      minimumKcal: null,
      maximumKcal: null,
      note: null,
    });
    expect(normalized.meals[0]!.defaultTime).toBeNull();
    expect(normalized.meals[0]!.options[0]!.items).toEqual([
      { food: "pão integral", quantity: "2", unit: "fatia" },
      { food: "mamão", quantity: null, unit: null },
    ]);
    expect(validateNutritionPlanComposition(normalized)).toEqual([]);
  });

  it("accepts a plan with a name only", () => {
    expect(
      validateNutritionPlanComposition(
        normalizeNutritionPlanComposition({ name: "Novo", dayTypes: [], meals: [] }),
      ),
    ).toEqual([]);
  });

  it.each([
    [{ minimumKcal: 1800, maximumKcal: null }],
    [{ minimumKcal: null, maximumKcal: 2000 }],
    [{ minimumKcal: 2200, maximumKcal: 1800 }],
    [{ minimumKcal: -1, maximumKcal: 10 }],
    [{ minimumKcal: 1.5, maximumKcal: 10 }],
    [{ minimumKcal: 0, maximumKcal: nutritionPlanLimits.kcal + 1 }],
  ])("refuses an incomplete or impossible energy range %#", (range) => {
    const composition = valid();
    const issues = validateNutritionPlanComposition({
      ...composition,
      dayTypes: [{ ...composition.dayTypes[0]!, ...range }],
    });
    expect(issues).toContainEqual({
      itemId: "training_day",
      field: "energyRange",
      code: "invalid",
    });
  });

  it("accepts a whole energy range", () => {
    const composition = valid();
    expect(
      validateNutritionPlanComposition({
        ...composition,
        dayTypes: [{ ...composition.dayTypes[0]!, minimumKcal: 1800, maximumKcal: 2200 }],
      }),
    ).toEqual([]);
  });

  it("reports each problem at its item", () => {
    const composition = valid();
    const meal = composition.meals[0]!;
    const issues = validateNutritionPlanComposition({
      name: "",
      dayTypes: [
        { ...composition.dayTypes[0]!, mealIds: ["missing", "breakfast", "breakfast"] },
        { ...composition.dayTypes[0]!, label: "" },
      ],
      meals: [
        {
          ...meal,
          defaultTime: "25:00",
          options: [
            { ...meal.options[0]!, items: [{ food: "", quantity: "x".repeat(41), unit: null }] },
            { ...meal.options[0]!, id: "bad id" },
          ],
        },
      ],
    });
    expect(issues).toEqual(
      expect.arrayContaining([
        { itemId: null, field: "name", code: "required" },
        { itemId: "training_day", field: "mealIds", code: "invalid" },
        { itemId: "training_day", field: "id", code: "duplicate" },
        { itemId: "training_day", field: "label", code: "required" },
        { itemId: "breakfast", field: "defaultTime", code: "invalid" },
        { itemId: "bread", field: "items.0.food", code: "required" },
        { itemId: "bread", field: "items.0.quantity", code: "too_long" },
        { itemId: "bad id", field: "id", code: "invalid" },
      ]),
    );
    expect(issues.filter((issue) => issue.field === "mealIds")).toHaveLength(2);
  });

  it("limits the size of a plan", () => {
    const composition = valid();
    const meal = composition.meals[0]!;
    const many = <T>(count: number, make: (index: number) => T) =>
      Array.from({ length: count }, (_, index) => make(index));
    const issues = validateNutritionPlanComposition({
      name: "x".repeat(nutritionPlanLimits.name + 1),
      dayTypes: many(nutritionPlanLimits.dayTypes + 1, (index) => ({
        ...composition.dayTypes[0]!,
        id: `day_${index}`,
      })),
      meals: [
        ...many(nutritionPlanLimits.meals, (index) => ({
          ...meal,
          id: `meal_${index}`,
          options: [],
        })),
        {
          ...meal,
          options: many(nutritionPlanLimits.options + 1, (index) => ({
            ...meal.options[0]!,
            id: `option_${index}`,
            items:
              index === 0
                ? many(nutritionPlanLimits.items + 1, () => meal.options[0]!.items[0]!)
                : [],
          })),
        },
      ],
    });
    expect(issues).toEqual(
      expect.arrayContaining([
        { itemId: null, field: "name", code: "too_long" },
        { itemId: null, field: "dayTypes", code: "too_many" },
        { itemId: null, field: "meals", code: "too_many" },
        { itemId: "breakfast", field: "options", code: "too_many" },
        { itemId: "option_0", field: "items", code: "too_many" },
      ]),
    );
  });
});

describe("standard meals and activation", () => {
  const base = normalizeNutritionPlanComposition(plan);

  it("accepts a new meal only from the standard list with its standard name", () => {
    expect(validateNutritionPlanMealNames(base, new Map())).toEqual([]);
    const meals = [{ ...base.meals[0]!, id: "brunch", label: "Brunch" }];
    expect(validateNutritionPlanMealNames({ ...base, meals }, new Map())).toEqual([
      { itemId: "brunch", field: "label", code: "invalid" },
    ]);
    expect(
      validateNutritionPlanMealNames(
        { ...base, meals: [{ ...base.meals[0]!, label: "Café" }] },
        new Map(),
      ),
    ).toHaveLength(1);
  });

  it("keeps the stored name of a meal the plan already has", () => {
    const meals = [{ ...base.meals[0]!, id: "post_workout", label: "Pós-treino" }];
    expect(
      validateNutritionPlanMealNames({ ...base, meals }, new Map([["post_workout", "Pós-treino"]])),
    ).toEqual([]);
  });

  it("lists the six standard meals in order", () => {
    expect(standardNutritionMeals.map((meal) => meal.label)).toEqual([
      "Café da manhã",
      "Lanche da manhã",
      "Almoço",
      "Lanche da tarde",
      "Jantar",
      "Ceia",
    ]);
  });

  it("needs a day type with a meal that has an option to activate", () => {
    expect(meetsNutritionPlanActivationMinimum(base)).toBe(true);
    expect(meetsNutritionPlanActivationMinimum({ name: "x", dayTypes: [], meals: [] })).toBe(false);
    expect(
      meetsNutritionPlanActivationMinimum({
        ...base,
        meals: base.meals.map((meal) => ({ ...meal, options: [] })),
      }),
    ).toBe(false);
    expect(
      meetsNutritionPlanActivationMinimum({
        ...base,
        dayTypes: base.dayTypes.map((dayType) => ({ ...dayType, mealIds: [] })),
      }),
    ).toBe(false);
  });
});
