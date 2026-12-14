import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanListProps = Readonly<{
  plans: readonly TrainingPlanListItemDto[];
  rename: TrainingPlanManagementAction;
}>;
