import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";

export type WorkoutExerciseSummaryProps = Readonly<{
  item: TrainingPlanExercise;
  exercise: TrainingDayExerciseDto;
  finished: boolean;
  /** How much of the exercise is done. */
  state: string;
  disabled: boolean;
  /** Applies one rest to the work sets of the exercise. */
  onRest: (restSeconds: number | null) => void;
}>;
