import type { TrainingPlanManagementResult } from "../application/training-plan-management.types";

export type TrainingPlanManagementAction = (
  formData: FormData,
) => Promise<TrainingPlanManagementResult>;

export type TrainingPlanManagementActions = Readonly<{
  rename: TrainingPlanManagementAction;
  renameWorkout: TrainingPlanManagementAction;
  activate: TrainingPlanManagementAction;
  remove: TrainingPlanManagementAction;
  removeWorkout: TrainingPlanManagementAction;
  linkWarmup: TrainingPlanManagementAction;
}>;
