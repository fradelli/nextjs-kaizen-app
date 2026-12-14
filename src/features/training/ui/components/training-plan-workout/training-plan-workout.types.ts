import type {
  ScheduledTrainingStartsDto,
  TrainingPlanWorkoutDto,
} from "@/features/training/application/training-dto";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingPlanWorkoutProps = Readonly<{
  workout: TrainingPlanWorkoutDto;
  /** Today's unfinished occurrence of this workout; when present, starting opens it. */
  scheduledStart: ScheduledTrainingStartsDto[string] | null;
  startAction: TrainingWorkoutStartAction;
}>;
