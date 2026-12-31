import type { CatalogOption } from "@/features/training/application/catalog.types";
import type {
  SaveTrainingPlanResult,
  TrainingPlanCompositionSnapshot,
} from "@/features/training/application/training-plan-composition.types";
import type { TrainingExerciseHistory } from "@/features/training/domain/training-day.types";
import type { TrainingPlanComposition } from "@/features/training/domain/training-plan-composition.types";
import type { WorkoutActivityDto } from "@/features/training/application/workout-activity.types";
import type { WorkoutActions } from "@/features/training/ui/training-action.types";
import type { ReadWorkout } from "./components/program-workout/program-workout.types";
import type { TrainingWorkoutOrigin } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";

export type ProgramEditorSave = (
  input: Readonly<{
    planId: string;
    expectedRevision: number | null;
    idempotencyKey: string;
    composition: TrainingPlanComposition;
    /** The scheduled workout edited, which must keep its address and use the new version. */
    activity?: Readonly<{ activityId: string; civilDate: string }>;
  }>,
) => Promise<SaveTrainingPlanResult>;

export type ProgramEditorSnapshot = TrainingPlanCompositionSnapshot &
  Readonly<{
    /** A workout is running or paused: the plan stays readable, never editable. */
    runLocked?: boolean;
    resumeHref?: string | null;
  }>;
export type ProgramEditorProps = Readonly<{
  workoutActions: WorkoutActions;
  /** The workout in progress, when it belongs to this program. */
  running?: WorkoutActivityDto | null;
  readWorkout: ReadWorkout;
  /** `null` creates a program. */
  snapshot: ProgramEditorSnapshot | null;
  /** The catalog items the composition already uses. */
  catalog: readonly CatalogOption[];
  /** What the person did in these exercises before, newest first. */
  history?: readonly TrainingExerciseHistory[];
  save: ProgramEditorSave;
  /** The workout of the address, open when the editor loads. */
  initialWorkoutId?: string | null;
  /** The page that opened that workout, where its way back leads. */
  origin?: TrainingWorkoutOrigin;
  /** The run lock of a new program, which has no snapshot to carry it. */
  lock?: Readonly<{ runLocked: boolean; resumeHref: string | null }>;
}>;

/** The working copy the browser keeps, with the revision it started from. */
export type ProgramEditorDraft = Readonly<{
  baseRevision: number | null;
  composition: TrainingPlanComposition;
}>;
