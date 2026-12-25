import type { PublicTrainingSessionDto } from "@/features/training/application/training-dto";
import type { TrainingPlanManagementActions } from "@/features/training/ui/training-plan-action.types";

export type TrainingPlanWorkoutCardProps = Readonly<{
  planVersionId: string;
  /** The active plan does not change here; its menu explains why instead. */
  planActive: boolean;
  session: PublicTrainingSessionDto;
  /** Letter of a main workout in the plan order; `null` for a warm-up. */
  marker: string | null;
  /** The main workouts a warm-up can be linked to; empty for a main workout. */
  mainWorkouts: readonly PublicTrainingSessionDto[];
  actions: Pick<TrainingPlanManagementActions, "renameWorkout" | "removeWorkout" | "linkWarmup">;
}>;
