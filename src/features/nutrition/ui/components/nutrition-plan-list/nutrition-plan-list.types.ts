import type {
  ActivateNutritionPlanResult,
  NutritionPlanListItem,
} from "@/features/nutrition/application/nutrition-plan.types";

export type NutritionPlanListProps = Readonly<{
  plans: readonly NutritionPlanListItem[];
  activate: (input: unknown) => Promise<ActivateNutritionPlanResult>;
}>;
