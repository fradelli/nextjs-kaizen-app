import type { TrainingPlanExercise } from "../domain/training-plan-composition.types";

/** One structural change of a running workout, with the list it produced. */
export type RunStep = Readonly<{
  next: readonly TrainingPlanExercise[];
  change: Readonly<{ kind: string; exerciseId: string; setId?: string }>;
}>;

/** What the server keeps of the workout in progress; its sets stay on the device that records them. */
export type RecordedRun = Readonly<{
  startedAt: string;
  paused: boolean;
  intervals: readonly Readonly<{ startedAt: string; endedAt: string | null }>[];
  revision: number;
  /** `null` for a run an older build started without its composition. */
  exercises: readonly TrainingPlanExercise[] | null;
}>;

export type RunInput = {
  activityId: string;
  civilDate: string;
  startedAt: string;
  kind: "pause" | "resume" | "discard" | "edit";
  revision?: number;
  /** The changes of one edit, in order; the last list is the result. */
  steps?: readonly RunStep[];
  scope?: "today" | "future";
  includeDependencies?: boolean;
};
export type RunResult = {
  status: "ok" | "locked" | "invalid" | "conflict" | "dependency";
  revision?: number;
  exercises?: readonly TrainingPlanExercise[];
};
