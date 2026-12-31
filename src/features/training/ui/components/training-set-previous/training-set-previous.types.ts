import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";

export type TrainingSetPreviousProps = Readonly<{
  exercise: TrainingDayExerciseDto;
  kind: "work" | "warmup";
  /** The position among the sets of the same kind. */
  ordinal: number;
}>;
