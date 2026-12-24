import { describe, expect, it } from "vitest";

import type { NutritionDayMeal } from "./nutrition-day.types";
import { initialNutritionMealDraft } from "./nutrition-meal-draft";

const meal: NutritionDayMeal = {
  mealDefinitionId: "m",
  mealId: "breakfast",
  label: "Café da manhã",
  defaultTime: null,
  required: true,
  note: null,
  options: [
    {
      optionDefinitionId: "a",
      optionId: "a",
      label: "Pão",
      note: null,
      items: [{ food: "pão", quantity: "1-2", unit: "fatia" }],
    },
    {
      optionDefinitionId: "b",
      optionId: "b",
      label: "Iogurte",
      note: null,
      items: [{ food: "iogurte", quantity: null, unit: null }],
    },
  ],
  execution: null,
};

describe("initialNutritionMealDraft", () => {
  it("opens on the default option with plan quantities as text and every food checked", () => {
    expect(initialNutritionMealDraft(meal)).toEqual({
      current: 0,
      options: [
        [{ key: "0-0", food: "pão", quantity: "1-2", unit: "fatia", eaten: true, extra: false }],
        [{ key: "1-0", food: "iogurte", quantity: "", unit: "", eaten: true, extra: false }],
      ],
    });
  });

  it("opens a recorded meal on its option with what was eaten", () => {
    const draft = initialNutritionMealDraft({
      ...meal,
      execution: {
        id: "e",
        status: "followed_different",
        optionDefinitionId: null,
        chosenOptionDefinitionId: "b",
        items: [
          { food: "iogurte", quantity: "1", unit: "pote", eaten: false, extra: false },
          { food: "banana", quantity: "100", unit: "g", eaten: true, extra: true },
        ],
        alternativeDescription: "x",
        comment: null,
        revision: 1,
      },
    });
    expect(draft.current).toBe(1);
    expect(draft.options[1]!.map((food) => [food.food, food.eaten, food.extra])).toEqual([
      ["iogurte", false, false],
      ["banana", true, true],
    ]);
    expect(draft.options[0]![0]!.quantity).toBe("1-2");
  });

  it("opens an earlier record without foods on the option it was recorded with", () => {
    const draft = initialNutritionMealDraft({
      ...meal,
      execution: {
        id: "e",
        status: "followed_plan",
        optionDefinitionId: "b",
        chosenOptionDefinitionId: "b",
        items: null,
        alternativeDescription: null,
        comment: null,
        revision: 0,
      },
    });
    expect(draft.current).toBe(1);
    expect(draft.options[1]!.map((food) => food.food)).toEqual(["iogurte"]);
  });
});
