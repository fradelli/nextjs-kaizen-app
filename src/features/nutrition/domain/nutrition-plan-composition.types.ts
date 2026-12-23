/** One food of an option. Quantity and unit are free text, such as "3-4" and "fatia". */
export type NutritionPlanItem = Readonly<{
  food: string;
  quantity: string | null;
  unit: string | null;
}>;

export type NutritionPlanOption = Readonly<{
  id: string;
  label: string;
  note: string | null;
  items: readonly NutritionPlanItem[];
}>;

export type NutritionPlanMeal = Readonly<{
  id: string;
  label: string;
  /** `HH:MM`, or `null` when the meal has no time. */
  defaultTime: string | null;
  required: boolean;
  note: string | null;
  options: readonly NutritionPlanOption[];
}>;

/** A day type: its optional energy range and the meals it uses, in plan order. */
export type NutritionPlanDayType = Readonly<{
  id: string;
  label: string;
  /** Both limits or neither; the app never fills in a missing range. */
  minimumKcal: number | null;
  maximumKcal: number | null;
  note: string | null;
  mealIds: readonly string[];
}>;

/** The whole plan the editor saves at once. */
export type NutritionPlanComposition = Readonly<{
  name: string;
  dayTypes: readonly NutritionPlanDayType[];
  meals: readonly NutritionPlanMeal[];
}>;

export type NutritionPlanCompositionIssue = Readonly<{
  /** The day type, meal, or option the issue belongs to; `null` for the plan. */
  itemId: string | null;
  field: string;
  code: "required" | "too_long" | "invalid" | "duplicate" | "too_many";
}>;
