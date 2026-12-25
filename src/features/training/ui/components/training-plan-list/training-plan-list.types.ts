import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanListProps = Readonly<{
  plans: readonly TrainingPlanListItemDto[];
  actions: Pick<TrainingPlanManagementActions, "rename" | "activate" | "remove">;
}>;
