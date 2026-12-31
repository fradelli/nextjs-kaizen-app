import type {
  CivilDate,
  TrainingExerciseRole,
  TrainingActivityEnergy,
  TrainingActivityIntensity,
  TrainingActivityType,
} from "../domain/training-day.types";
import type { TrainingPlanExercise } from "../domain/training-plan-composition.types";

export type TrainingMutationResult =
  | Readonly<{ status: "saved"; revision: number }>
  | Readonly<{ status: "conflict"; message: string }>
  | Readonly<{ status: "invalid"; message: string; field?: string }>
  | Readonly<{ status: "not_found"; message: string }>
  | Readonly<{ status: "pending_confirmation"; message: string; pendingCount: number }>;

export type AddTrainingActivityCommand = Readonly<{
  workspaceId: string;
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
          durationSeconds?: string;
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
  durationSeconds?: number | null;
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
  /** The scheduled activity, or the ID the browser created for one that does not exist yet. */
  activityId: string;
  /** The day of the scheduled activity. */
  civilDate: CivilDate;
  sessionId: string;
  /** The revision of the program the browser showed; `null` accepts the current one. */
  planRevision: number | null;
  /** When the person pressed start, even when the request arrives later. */
  startedAt: string;
  /** The same instant in the training time zone: the day and minute of an added activity. */
  startedOn: Readonly<{ civilDate: CivilDate; minute: number }>;
}>;

export type StartTrainingWorkoutResult =
  | Readonly<{
      status: "started";
      /** Another ID than the one sent when the workout was already on the schedule. */
      activityId: string;
      civilDate: CivilDate;
      activityRevision: number;
      run: Readonly<{ revision: number; exercises: readonly TrainingPlanExercise[] }>;
    }>
  /** Another workout is running. */
  | Readonly<{ status: "locked"; resumeHref: string }>
  /** The program changed after the browser read it. */
  | Readonly<{ status: "changed" }>
  | Exclude<TrainingMutationResult, Readonly<{ status: "saved" }>>;
