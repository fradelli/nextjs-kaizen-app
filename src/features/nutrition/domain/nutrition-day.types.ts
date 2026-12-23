import type { NutritionPlanItem } from "./nutrition-plan-composition.types";

export type MealExecutionStatus = "pending" | "followed_plan" | "followed_different" | "skipped";

/** A food as eaten: the plan's food or one added for that day only. */
export type NutritionEatenItem = Readonly<{
  food: string;
  /** Text as the person typed or the plan wrote it; never converted. */
  quantity: string | null;
  unit: string | null;
  eaten: boolean;
  /** Added on that day only; the plan never has it. */
  extra: boolean;
}>;

export type NutritionDayOption = Readonly<{
  optionDefinitionId: string;
  optionId: string;
  label: string;
  note: string | null;
  items: readonly NutritionPlanItem[];
}>;

export type NutritionMealExecution = Readonly<{
  id: string;
  status: MealExecutionStatus;
  /** Set only for `followed_plan`, as the database requires. */
  optionDefinitionId: string | null;
  /** The option that was on screen when the meal was concluded. */
  chosenOptionDefinitionId: string | null;
  items: readonly NutritionEatenItem[] | null;
  alternativeDescription: string | null;
  comment: string | null;
  revision: number;
}>;

export type NutritionDayMeal = Readonly<{
  mealDefinitionId: string;
  mealId: string;
  label: string;
  /** Shown only when the plan has one; never estimated. */
  defaultTime: string | null;
  required: boolean;
  note: string | null;
  /** In plan order; the first is the default of the diet. */
  options: readonly NutritionDayOption[];
  execution: NutritionMealExecution | null;
}>;

export type NutritionDayType = Readonly<{
  dayTypeDefinitionId: string;
  dayTypeId: string;
  label: string;
}>;

/** The diet of one civil date in a workspace. */
export type NutritionDay =
  | Readonly<{ status: "no_plan"; civilDate: string; today: string }>
  | Readonly<{
      status: "ready";
      civilDate: string;
      today: string;
      plan: Readonly<{ planId: string; planVersionId: string; name: string }>;
      dayTypes: readonly NutritionDayType[];
      /** `null` until the person chooses it; it is never guessed. */
      dayType: NutritionDayType | null;
      /** The day's assignment, when one exists, for the revision of the next change. */
      assignment: Readonly<{ id: string; revision: number; frozen: boolean }> | null;
      /** Empty while the day type is not chosen. */
      meals: readonly NutritionDayMeal[];
    }>;
