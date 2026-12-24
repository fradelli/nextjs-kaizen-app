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
  workspaceId: string;
  planVersionId: string;
}>;

export type TrainingPlanManagementResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{ status: "unchanged" }>
  | Readonly<{ status: "invalid"; field?: "name" | "planVersionId" | "sessionId" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "conflict" }>;
