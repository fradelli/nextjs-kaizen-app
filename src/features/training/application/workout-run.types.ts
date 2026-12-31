import type { TrainingPlanExercise } from "../domain/training-plan-composition.types";

/** One structural change of a running workout, with the list it produced. */
export type RunStep = Readonly<{
  next: readonly TrainingPlanExercise[];
  change: Readonly<{ kind: string; exerciseId: string; setId?: string }>;
}>;

export type RunInput = {
  activityId: string;
  civilDate: string;
  startedAt: string;
  kind: "start" | "pause" | "resume" | "discard" | "edit";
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
