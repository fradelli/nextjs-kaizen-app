import type { NutritionPlanListItem } from "@/features/nutrition/application/nutrition-plan.types";

export type NutritionPlanCardProps = Readonly<{
  plan: NutritionPlanListItem;
  onActivate: (button: HTMLButtonElement) => void;
}>;
