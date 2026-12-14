import type { PublicTrainingSessionDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementAction } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanWorkoutCardProps = Readonly<{
  planVersionId: string;
  session: PublicTrainingSessionDto;
  /** Letter of a main workout in the plan order; `null` for a warm-up. */
  marker: string | null;
  /** Names the workout in place; a warm-up has none. */
  rename?: TrainingPlanManagementAction;
}>;
