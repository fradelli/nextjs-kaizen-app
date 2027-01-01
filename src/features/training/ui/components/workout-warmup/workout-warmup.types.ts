import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type { TrainingExerciseProps } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise.types";

export type WorkoutWarmupProps = Readonly<{
  session: TrainingDaySessionDto;
  /** How each exercise is recorded; without it, the warm-up is only to read. */
  record?: (
    exercise: TrainingDaySessionDto["exercises"][number],
  ) => Pick<
    TrainingExerciseProps,
    | "activityId"
    | "civilDate"
    | "disabled"
    | "saveExerciseAction"
    | "executionDraft"
    | "onExecutionDraftChange"
  >;
}>;
