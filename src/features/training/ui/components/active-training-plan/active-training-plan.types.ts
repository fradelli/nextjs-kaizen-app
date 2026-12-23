import type { TrainingPlanDetailDto } from "@/features/training/application/training-dto";

export type ActiveTrainingPlanProps = Readonly<{
  /** The active plan, or `null` when Plans shows none as active. */
  plan: TrainingPlanDetailDto | null;
}>;
