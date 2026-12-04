import type { PublicTrainingSessionDto } from "@/features/training/application/training-dto";

export type TrainingPlanSessionProps = Readonly<{
  session: PublicTrainingSessionDto;
}>;
