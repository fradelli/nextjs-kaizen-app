import type { TrainingEnvironment } from "../domain/training-day.types";

export type RenameTrainingPlanCommand = Readonly<{
  workspaceId: string;
  planVersionId: string;
  name: string;
}>;

export type RenameTrainingWorkoutCommand = Readonly<{
  workspaceId: string;
  planVersionId: string;
  sessionId: string;
  name: string;
}>;

export type ActivateTrainingPlanVersionCommand = Readonly<{
  /** Without a workspace, only an imported composition can be activated. */
  workspaceId?: string;
  environment: TrainingEnvironment;
  planVersionId: string;
}>;

export type TrainingPlanManagementResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{ status: "unchanged" }>
  | Readonly<{ status: "invalid"; field?: "name" | "planVersionId" | "sessionId" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "conflict" }>;
