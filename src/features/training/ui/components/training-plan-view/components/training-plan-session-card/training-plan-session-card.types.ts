import type {
  ScheduledTrainingStartsDto,
  TrainingPlanDetailDto,
} from "@/features/training/application/training-dto";
import type { TrainingWorkoutStartAction } from "@/features/training/ui/training-action.types";

export type TrainingPlanSessionCardProps = Readonly<{
  plan: TrainingPlanDetailDto;
  session: TrainingPlanDetailDto["sessions"][number];
  scheduledStart: ScheduledTrainingStartsDto[string] | null;
  startAction: TrainingWorkoutStartAction;
}>;
