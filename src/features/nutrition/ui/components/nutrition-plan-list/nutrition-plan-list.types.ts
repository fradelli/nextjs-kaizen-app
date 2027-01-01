import type {
  ActivateNutritionPlanResult,
  DeleteNutritionPlanResult,
  NutritionPlanListItem,
  RenameNutritionPlanResult,
} from "@/features/nutrition/application/nutrition-plan.types";

export type NutritionPlanListProps = Readonly<{
  plans: readonly NutritionPlanListItem[];
  actions: Readonly<{
    rename: (input: unknown) => Promise<RenameNutritionPlanResult>;
    activate: (input: unknown) => Promise<ActivateNutritionPlanResult>;
    order: (input: unknown) => Promise<ActivateNutritionPlanResult>;
    remove: (input: unknown) => Promise<DeleteNutritionPlanResult>;
  }>;
}>;
