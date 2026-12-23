import type { NutritionFoodDraft } from "@/features/nutrition/domain/nutrition-meal-draft";

export type NutritionFoodRowProps = Readonly<{
  id: string;
  food: NutritionFoodDraft;
  onChange: (change: Partial<NutritionFoodDraft>) => void;
  onRemove: () => void;
}>;
