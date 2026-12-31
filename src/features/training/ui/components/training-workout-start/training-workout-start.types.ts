import type { ScheduledTrainingStartsDto } from "@/features/training/application/training-dto";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingWorkoutStartProps = Readonly<{
  sessionId: string;
  /** Today's unfinished occurrence of this workout; when present, starting opens it. */
  scheduledStart: ScheduledTrainingStartsDto[string] | null;
  action: TrainingWorkoutStartAction;
}>;
