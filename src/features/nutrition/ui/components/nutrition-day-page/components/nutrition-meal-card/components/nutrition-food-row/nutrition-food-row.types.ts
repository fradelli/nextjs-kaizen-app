import type { NutritionFoodDraft } from "@/features/nutrition/domain/nutrition-meal-draft";

export type NutritionFoodRowProps = Readonly<{
  id: string;
  food: NutritionFoodDraft;
  /** Another option of the meal is concluded. */
  disabled?: boolean;
  onChange: (change: Partial<NutritionFoodDraft>) => void;
  onRemove: () => void;
}>;
