import type { TrainingPlanListItemDto } from "@/features/training/application/training-dto";

export type TrainingPlanListProps = Readonly<{ plans: readonly TrainingPlanListItemDto[] }>;
