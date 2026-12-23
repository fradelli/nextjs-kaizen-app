import type { NutritionDayMeal } from "./nutrition-day.types";

/** A food row of a meal card: the plan's food or one added for that day only. */
export type NutritionFoodDraft = Readonly<{
  key: string;
  food: string;
  /** Text, as the plan wrote it or the person typed it; never converted. */
  quantity: string;
  unit: string;
  eaten: boolean;
  extra: boolean;
}>;

/** What the person sees and changes on a meal card before it is concluded. */
export type NutritionMealDraft = Readonly<{
  /** Index of the option on screen; the first is the default of the diet. */
  current: number;
  options: readonly (readonly NutritionFoodDraft[])[];
}>;

export const nutritionExtraUnits = ["g", "ml", "L"] as const;
export type NutritionExtraUnit = (typeof nutritionExtraUnits)[number];

/**
 * The card as the plan prescribes it: the default option on screen, quantities from the plan, and
 * every food checked. A recorded meal opens on the option it was recorded with and what was eaten.
 */
export function initialNutritionMealDraft(meal: NutritionDayMeal): NutritionMealDraft {
  const options = meal.options.map((option, optionIndex) =>
    option.items.map((item, itemIndex) => ({
      key: `${optionIndex}-${itemIndex}`,
      food: item.food,
      quantity: item.quantity ?? "",
      unit: item.unit ?? "",
      eaten: true,
      extra: false,
    })),
  );
  const execution = meal.execution;
  const recorded = execution?.chosenOptionDefinitionId
    ? meal.options.findIndex(
        (option) => option.optionDefinitionId === execution.chosenOptionDefinitionId,
      )
    : -1;
  if (recorded < 0) return { current: 0, options };
  // A record without foods still opens on the option it was recorded with.
  if (!execution?.items) return { current: recorded, options };
  options[recorded] = execution.items.map((item, itemIndex) => ({
    key: `${recorded}-r${itemIndex}`,
    food: item.food,
    quantity: item.quantity ?? "",
    unit: item.unit ?? "",
    eaten: item.eaten,
    extra: item.extra,
  }));
  return { current: recorded, options };
}
