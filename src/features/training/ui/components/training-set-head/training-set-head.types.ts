import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";

export type TrainingSetHeadProps = Readonly<{
  exercise: TrainingDayExerciseDto;
  /** Names the reference column. */
  reference: string;
}>;
