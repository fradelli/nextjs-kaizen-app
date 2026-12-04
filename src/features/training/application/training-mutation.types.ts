import type {
  CivilDate,
  TrainingExerciseRole,
  TrainingActivityEnergy,
  TrainingActivityIntensity,
  TrainingActivityType,
} from "../domain/training-day.types";

export type TrainingMutationResult =
  | Readonly<{ status: "saved"; revision: number }>
  | Readonly<{ status: "conflict"; message: string }>
  | Readonly<{ status: "invalid"; message: string; field?: string }>
  | Readonly<{ status: "not_found"; message: string }>
  | Readonly<{ status: "pending_confirmation"; message: string; pendingCount: number }>;

export type AddTrainingActivityCommand = Readonly<{
  workspaceId: string;
  environment: "local" | "preview" | "staging" | "production";
  civilDate: CivilDate;
  type: TrainingActivityType;
  name: string;
  sport: string | null;
  sessionId: string | null;
  preparationSessionId?: string | null;
  plannedStartTime: string;
  plannedEndTime: string;
}>;

export type ControlTrainingActivityCommand = Readonly<{
  workspaceId: string;
  civilDate: CivilDate;
  activityId: string;
  action: "complete" | "record_completed" | "update_feedback";
  intensity: TrainingActivityIntensity | null;
  energy: TrainingActivityEnergy | null;
  comment: string | null;
  expectedRevision: number;
  executionDraft?: TrainingActivityExecutionInput | null;
  completionRequestedAt?: string;
}>;

export type TrainingActivityExecutionInput = Readonly<{
  version: 1;
  activityId: string;
  civilDate: string;
  expectedRevision: number;
  status: "in_progress" | "paused";
  startedAt: string;
  intervals: readonly Readonly<{ startedAt: string; endedAt: string | null }>[];
  exercises: Readonly<
    Record<
      string,
      Readonly<{
        sessionId: string;
        exerciseId: string;
        role: "main" | "preparation";
        completed: boolean;
        comment: string;
        sets: readonly Readonly<{
          setNumber: number;
          kind?: "warmup" | "work";
          confirmed?: boolean | null;
          value: string;
          leftValue: string;
          rightValue: string;
          directionValues: Readonly<Record<string, string>>;
          loadKg: string;
        }>[];
      }>
    >
  >;
}>;

export type SaveTrainingActivityExerciseCommand = Readonly<{
  workspaceId: string;
  civilDate: CivilDate;
  activityId: string;
  sessionId: string;
  exerciseId: string;
  role: TrainingExerciseRole;
  completed: boolean;
  comment: string | null;
  expectedRevision: number | null;
  sets: readonly TrainingActivitySetResultInput[];
}>;

export type TrainingActivitySetResultInput = Readonly<{
  kind?: "warmup" | "work";
  confirmed?: boolean | null;
  setNumber: number;
  value: number;
  leftValue: number | null;
  rightValue: number | null;
  directionValues: Readonly<Record<string, number>> | null;
  loadKg: string | null;
}>;

export type UpdateTrainingActivityCommand = AddTrainingActivityCommand &
  Readonly<{
    targetCivilDate?: CivilDate;
    activityId: string;
    expectedRevision: number;
  }>;

export type DeleteTrainingActivityCommand = Readonly<{
  workspaceId: string;
  civilDate: CivilDate;
  activityId: string;
  expectedRevision: number;
}>;

export type StartTrainingWorkoutCommand = Readonly<{
  workspaceId: string;
  environment: AddTrainingActivityCommand["environment"];
  civilDate: CivilDate;
  /** Minute of the day, in the training time zone, when the start was requested. */
  currentMinute: number;
  sessionId: string;
  /** `undefined` suggests the compatible warm-up, `null` removes it. */
  preparationSessionId?: string | null;
  /** Generated once per start dialog; it becomes the ID of the added activity. */
  requestId: string;
}>;

export type StartTrainingWorkoutResult =
  | Readonly<{ status: "started"; activityId: string; civilDate: CivilDate; created: boolean }>
  | Exclude<TrainingMutationResult, Readonly<{ status: "saved" }>>;
