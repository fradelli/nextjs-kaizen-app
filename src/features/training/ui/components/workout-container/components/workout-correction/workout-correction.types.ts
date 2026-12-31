import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingFormAction } from "@/features/training/ui/training-action.types";

export type WorkoutCorrectionProps = Readonly<{
  /** The exercise as the server recorded it. */
  exercise: TrainingDayExerciseDto;
  civilDate: string;
  activityId: string;
  sessionId: string;
  /** `null` when the date no longer accepts a correction. */
  action: TrainingFormAction | null;
}>;
