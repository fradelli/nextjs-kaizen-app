import type { PublicTrainingExerciseDto } from "@/features/training/application/training-dto";

export type TrainingPlanExerciseProps = Readonly<{
  exercise: PublicTrainingExerciseDto;
}>;
