import type { PublicTrainingPlanDto } from "@/features/training/application/training-dto";

export type TrainingPlanViewProps = Readonly<{
  plan: PublicTrainingPlanDto;
}>;
