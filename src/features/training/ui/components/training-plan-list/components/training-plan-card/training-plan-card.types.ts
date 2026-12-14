import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanCardProps = Readonly<{
  plan: TrainingPlanListItemDto;
  /** The plan that "Tornar ativo" replaces, or `null` when none is active. */
  activePlan: TrainingPlanListItemDto | null;
  actions: TrainingPlanManagementActions;
}>;
