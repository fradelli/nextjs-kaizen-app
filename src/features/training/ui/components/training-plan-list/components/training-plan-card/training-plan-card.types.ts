import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanCardProps = Readonly<{
  plan: TrainingPlanListItemDto;
  rename: TrainingPlanManagementActions["rename"];
}>;
