import type { TrainingActivityDto } from "@/features/training/application/training-dto";
import type { RunInput, RunResult } from "@/features/training/application/workout-run.types";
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

export type UseTrainingActivityDraftInput = Readonly<{
  activity: TrainingActivityDto;
  civilDate: string;
  /** The server run of a dedicated workout; without it the draft stays local only. */
  runAction?: (input: RunInput) => Promise<RunResult>;
}>;

export type TrainingDraftReconciliation = "none" | "cleared" | "preserved" | "storage_error";
