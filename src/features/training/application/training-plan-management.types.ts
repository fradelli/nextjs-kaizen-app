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

export type OrderTrainingPlansCommand = Readonly<{
  workspaceId: string;
  /** Every program of the list, from the top. */
  planIds: readonly string[];
  /** The version that becomes the main program in the same save, or `null`. */
  activate: string | null;
}>;

export type DeleteTrainingPlanCommand = ActivateTrainingPlanVersionCommand;

export type TrainingPlanManagementResult =
  | Readonly<{ status: "saved" }>
  | Readonly<{ status: "unchanged" }>
  | Readonly<{ status: "invalid"; field?: "name" | "planVersionId" | "sessionId" }>
  | Readonly<{ status: "not_found" }>
  | Readonly<{ status: "conflict" }>
  /** The active plan is not deleted; another plan becomes active first. */
  | Readonly<{ status: "active_plan" }>;
