import type { TrainingPlanDetailDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanViewProps = Readonly<{
  plan: TrainingPlanDetailDto;
  actions: TrainingPlanManagementActions;
}>;
