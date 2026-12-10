import type {
  ScheduledTrainingStartsDto,
  TrainingPlanDetailDto,
} from "@/features/training/application/training-dto";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingPlanViewProps = Readonly<{
  plan: TrainingPlanDetailDto;
  scheduledStarts: ScheduledTrainingStartsDto;
  startAction: TrainingWorkoutStartAction;
}>;
