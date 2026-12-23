import type { NutritionFoodDraft } from "@/features/nutrition/domain/nutrition-meal-draft";

export type NutritionMealRecordedProps = Readonly<{
  label: string;
  foods: readonly NutritionFoodDraft[];
  /** What an earlier record says was eaten, when it has no list of foods. */
  description: string | null;
  comment: string | null;
}>;
