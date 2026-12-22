import type {
  ScheduledTrainingStartsDto,
  TrainingPlanWorkoutDto,
} from "@/features/training/application/training-dto";
import type { TrainingWorkoutOrigin } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingPlanWorkoutProps = Readonly<{
  workout: TrainingPlanWorkoutDto;
  /** Today's unfinished occurrence of this workout; when present, starting opens it. */
  scheduledStart: ScheduledTrainingStartsDto[string] | null;
  startAction: TrainingWorkoutStartAction;
  /** The page that opened the workout, where "Back" leads; the plan by default. */
  origin?: TrainingWorkoutOrigin;
}>;
