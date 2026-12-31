import type { CivilDate } from "../domain/training-day.types";
import type {
  TrainingPlanComposition,
  TrainingPlanCompositionIssue,
  TrainingPlanExerciseRules,
} from "../domain/training-plan-composition.types";

export type SaveTrainingPlanCommand = Readonly<{
  workspaceId: string;
  /** The plan ID; a new plan gets a UUID once, when the person starts creating it. */
  planId: string;
  /** `null` creates the plan; otherwise the revision the edit started from. */
  expectedRevision: number | null;
  /** One key per save attempt: repeating it repeats the first result. */
  idempotencyKey: string;
  composition: TrainingPlanComposition;
  /** The scheduled workout the plan was edited from; it keeps its address after the save. */
  activity?: Readonly<{ activityId: string; civilDate: CivilDate }>;
}>;

export type SaveTrainingPlanResult =
  | Readonly<{ status: "saved"; planId: string; revision: number; planVersionId: string }>
  | Readonly<{ status: "invalid"; issues: readonly TrainingPlanCompositionIssue[] }>
  /** Another save changed the plan first, or a plan with this ID already exists. */
  | Readonly<{ status: "conflict"; currentRevision: number }>
  /** The idempotency key was already used for a different save. */
  | Readonly<{ status: "key_reused" }>
  | Readonly<{ status: "not_found" }>
  /** The active plan cannot change until a workout in progress is protected. */
  | Readonly<{ status: "active_plan" }>;

export type TrainingPlanExerciseOption = TrainingPlanExerciseRules &
  Readonly<{ exerciseId: string; name: string }>;

/** A plan as the editor opens it: its current composition and the revision to save against. */
export type TrainingPlanCompositionSnapshot = Readonly<{
  planId: string;
  planVersionId: string;
  revision: number;
  active: boolean;
  composition: TrainingPlanComposition;
  /** Whether a workout in progress holds the active plan. */
  runLocked?: boolean;
  /** Where the workout in progress resumes; `null` without one. */
  resumeHref?: string | null;
}>;
