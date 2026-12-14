import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanRenameButtonProps = Readonly<{
  plan: Pick<TrainingPlanListItemDto, "id" | "planId" | "name">;
  action: TrainingPlanManagementAction;
}>;
