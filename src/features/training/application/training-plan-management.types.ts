import type { TrainingEnvironment } from "../domain/training-day.types";

export type RenameTrainingPlanCommand = Readonly<{
  workspaceId: string;
  planVersionId: string;
  name: string;
}>;

export type ActivateTrainingPlanVersionCommand = Readonly<{
  environment: TrainingEnvironment;
  planVersionId: string;
}>;

export type TrainingPlanManagementResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{ status: "unchanged" }>
  | Readonly<{ status: "invalid"; field?: "name" | "planVersionId" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "conflict" }>;
