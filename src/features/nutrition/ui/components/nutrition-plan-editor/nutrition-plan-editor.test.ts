import { describe, expect, it } from "vitest";

import {
  addStandardMeal,
  checkDraft,
  issuesToErrors,
  move,
  toComposition,
  toDraft,
} from "./nutrition-plan-editor.utils";

describe("nutrition plan editor draft", () => {
  it("adds standard meals in the standard order and never twice", () => {
    let meals = addStandardMeal([], "dinner");
    meals = addStandardMeal(meals, "breakfast");
    meals = addStandardMeal(meals, "lunch");
    meals = addStandardMeal(meals, "lunch");
    expect(meals.map((meal) => [meal.id, meal.label, meal.options.length])).toEqual([
      ["breakfast", "Café da manhã", 0],
      ["lunch", "Almoço", 0],
      ["dinner", "Jantar", 0],
    ]);
    expect(meals[0]).toMatchObject({ defaultTime: "", note: "" });
  });

  it("keeps blank optional fields absent and reads numbers", () => {
    const draft = toDraft(null);
    draft.name = " Semana ";
    draft.meals = addStandardMeal([], "lunch");
    draft.dayTypes = [
      {
        key: "k",
        id: "day",
        label: "Dia",
        minimumKcal: "",
        maximumKcal: "",
        note: " ",
        mealIds: ["lunch"],
      },
    ];
    expect(checkDraft(draft)).toEqual({});
    expect(toComposition(draft)).toEqual({
      name: "Semana",
      dayTypes: [
        {
          id: "day",
          label: "Dia",
          minimumKcal: null,
          maximumKcal: null,
          note: null,
          mealIds: ["lunch"],
        },
      ],
      meals: [
        {
          id: "lunch",
          label: "Almoço",
          defaultTime: null,
          required: true,
          note: null,
          options: [],
        },
      ],
    });
  });

  it("finds missing names, half energy ranges, and bad times before saving", () => {
    const draft = toDraft(null);
    draft.meals = addStandardMeal([], "lunch");
    draft.meals[0]!.defaultTime = "7h";
    draft.meals[0]!.options = [
      {
        key: "o",
        id: "opt",
        label: "",
        note: "",
        items: [{ key: "i", food: "", quantity: "", unit: "" }],
      },
    ];
    draft.dayTypes = [
      {
        key: "k",
        id: "day",
        label: "",
        minimumKcal: "1800",
        maximumKcal: "",
        note: "",
        mealIds: [],
      },
    ];
    expect(checkDraft(draft)).toEqual({
      "plan:name": "errorRequired",
      "day:label": "errorRequired",
      "day:energyRange": "errorEnergy",
      "lunch:defaultTime": "errorTime",
      "opt:label": "errorRequired",
      "opt:items.0.food": "errorRequired",
    });
  });

  it("maps server issues to fields and moves items", () => {
    expect(
      issuesToErrors([
        { itemId: null, field: "name", code: "too_long" },
        { itemId: "brunch", field: "label", code: "invalid" },
      ]),
    ).toEqual({ "plan:name": "errorTooLong", "brunch:label": "errorInvalid" });
    expect(move(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(move(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});
