import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type {
  WorkoutStartInput,
  WorkoutStartResult,
} from "@/features/training/application/workout-activity.types";
import type {
  RecordedRun,
  RunInput,
  RunResult,
} from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import type { TrainingSetDraft } from "../use-training-exercise-draft/use-training-exercise-draft.types";

export type TrainingExerciseExecutionDraft = {
  sessionId: string;
  exerciseId: string;
  role: "main" | "preparation";
  completed: boolean;
  rest?: { setNumber: number; endsAt: number };
  comment: string;
  sets: readonly TrainingSetDraft[];
};

export type TrainingActivityExecutionDraft = {
  activityName?: string;
  version: 1;
  activityId: string;
  civilDate: string;
  expectedRevision: number;
  status: "in_progress" | "paused";
  startedAt: string;
  intervals: readonly { startedAt: string; endedAt: string | null }[];
  exercises: Record<string, TrainingExerciseExecutionDraft>;
  /** The server run of a dedicated workout; absent in drafts of older builds. */
  run?: TrainingRunDraft;
  /** Where the workout comes from, so its program finds it again. */
  workout?: Readonly<{ planId: string | null; planVersionId: string | null; workoutId: string }>;
  /** Present until the server records the start. */
  start?: Readonly<{
    planRevision: number | null;
    /** The activity exists only on this device. */
    created?: boolean;
  }>;
};

export type TrainingRunDraft = {
  revision: number;
  exercises: readonly TrainingPlanExercise[];
  /** Actuals by `exercise.id:set.id`, so a structural change keeps unaffected sets. */
  sets: Record<string, TrainingSetDraft>;
  /** The exercises the person marked as finished, by item ID, even with sets left. */
  completed?: Readonly<Record<string, boolean>>;
  rest?: { key: string; endsAt: number };
};

/** The saved workout that a start copies to its run, without waiting for the server. */
export type TrainingWorkoutSource = Readonly<{
  /** `null` for a workout that left its program. */
  planId: string | null;
  planVersionId: string | null;
  planRevision: number | null;
  workoutId: string;
  exercises: readonly TrainingPlanExercise[];
}>;

/** Why the server has not recorded the start; the records stay on the device meanwhile. */
export type WorkoutStartIssue =
  | Readonly<{ kind: "unreachable" }>
  | Readonly<{ kind: "locked"; resumeHref: string }>
  | Readonly<{ kind: "changed" }>
  | Readonly<{ kind: "replaced" }>
  | Readonly<{ kind: "refused"; message: string }>;

export type UseTrainingActivityDraftInput = Readonly<{
  /** With an empty ID while no activity exists: a start creates one on this device. */
  activity: TrainingActivityDto;
  civilDate: string;
  /** Present for a workout screen, whose start the server records in `startAction`. */
  workout?: TrainingWorkoutSource;
  startAction?: (input: WorkoutStartInput) => Promise<WorkoutStartResult>;
  /** The server run of a dedicated workout; without it the draft stays local only. */
  runAction?: (input: RunInput) => Promise<RunResult>;
  /** The run of this workout on the server, which resumes when this device has no draft of it. */
  recordedRun?: RecordedRun | null;
}>;

export type TrainingDraftReconciliation = "none" | "cleared" | "preserved" | "storage_error";
