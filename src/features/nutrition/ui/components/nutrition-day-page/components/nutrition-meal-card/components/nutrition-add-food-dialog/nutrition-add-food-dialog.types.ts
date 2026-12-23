import type { NutritionFoodDraft } from "@/features/nutrition/domain/nutrition-meal-draft";

export type NutritionAddFoodDialogProps = Readonly<{
  open: boolean;
  mealName: string;
  onOpenChange: (open: boolean) => void;
  onAdd: (food: Pick<NutritionFoodDraft, "food" | "quantity" | "unit">) => void;
}>;
