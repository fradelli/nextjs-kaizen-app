import type { PublicTrainingSessionDto } from "@/features/training/application/training-dto";

export type TrainingPlanWorkoutCardProps = Readonly<{
  planVersionId: string;
  session: PublicTrainingSessionDto;
  /** Letter of a main workout in the plan order; `null` for a warm-up. */
  marker: string | null;
}>;
