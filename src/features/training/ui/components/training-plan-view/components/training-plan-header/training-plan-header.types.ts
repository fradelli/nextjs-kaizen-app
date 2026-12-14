import type { TrainingPlanDetailDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanHeaderProps = Readonly<{
  plan: TrainingPlanDetailDto;
  workoutCount: number;
  actions: TrainingPlanManagementActions;
}>;
