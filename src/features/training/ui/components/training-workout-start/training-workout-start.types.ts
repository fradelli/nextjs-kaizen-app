import type { ScheduledTrainingStartsDto } from "@/features/training/application/training-dto";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingWorkoutWarmupOption = Readonly<{ sessionId: string; name: string }>;

export type TrainingWorkoutStartProps = Readonly<{
  sessionId: string;
  sessionName: string;
  /** Today's unfinished occurrence of this workout; when present, starting opens it. */
  scheduledStart: ScheduledTrainingStartsDto[string] | null;
  /** The suggested warm-up first, then the other warm-ups of the plan. */
  warmups: readonly TrainingWorkoutWarmupOption[];
  suggestedWarmupId: string | null;
  action: TrainingWorkoutStartAction;
}>;
