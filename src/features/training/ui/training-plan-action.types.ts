import type { TrainingPlanManagementResult } from "../application/training-plan-management.types";

export type TrainingPlanManagementAction = (
  formData: FormData,
) => Promise<TrainingPlanManagementResult>;

export type TrainingPlanManagementActions = Readonly<{
  rename: TrainingPlanManagementAction;
  activate: TrainingPlanManagementAction;
  remove: TrainingPlanManagementAction;
  order: (
    input: Readonly<{ planIds: readonly string[]; activate: string | null }>,
  ) => Promise<TrainingPlanManagementResult>;
}>;
