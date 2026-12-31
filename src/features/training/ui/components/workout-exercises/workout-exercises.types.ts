import type { ReactNode } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import type {
  TrainingPlanExercise,
  TrainingPlanSet,
} from "@/features/training/domain/training-plan-composition.types";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";

/** What one change did, named by the logical item ID it touched. */
export type WorkoutChange = Readonly<{
  kind:
    | "addExercise"
    | "replaceExercise"
    | "removeExercise"
    | "moveExercise"
    | "addSet"
    | "removeSet"
    | "moveSet"
    | "editSet"
    | "editRest"
    | "notes";
  exerciseId: string;
  setId?: string;
}>;

/** One set of an exercise, with its place in the table. */
export type WorkoutSetPosition = Readonly<{
  exercise: TrainingPlanExercise;
  set: TrainingPlanSet;
  index: number;
  /** The position among the sets of the same kind. */
  ordinal: number;
}>;

/**
 * What a running workout records. With it, the load and the measure of each set are what was done
 * and the check works; without it, they are the prescription.
 */
export type WorkoutRecord = Readonly<{
  /** The date no longer accepts records, or the workout is being edited. */
  disabled: boolean;
  /** Outside the edit of the workout, only a set can be added. */
  editing: boolean;
  /** A finished exercise shows only its header. */
  finished: (exercise: TrainingPlanExercise) => boolean;
  onFinish: (exercise: TrainingPlanExercise, finished: boolean) => void;
  set: (exercise: TrainingPlanExercise, index: number) => TrainingSetDraft;
  onMeasure: (position: WorkoutSetPosition, field: string, value: string) => void;
  onToggle: (position: WorkoutSetPosition) => void;
  /** The note of this workout; the note of the program shows in "How to perform". */
  comment: (exercise: TrainingPlanExercise) => string;
  onComment: (exercise: TrainingPlanExercise, comment: string) => void;
}>;

export type WorkoutExercisesProps = Readonly<{
  exercises: readonly TrainingPlanExercise[];
  /** The same exercises in the form the set table reads. */
  session: TrainingDaySessionDto;
  catalog: readonly CatalogOption[];
  onChange: (
    next: readonly TrainingPlanExercise[],
    added: readonly CatalogOption[],
    change: WorkoutChange,
  ) => void;
  record?: WorkoutRecord;
  /** What closes the card of an exercise, such as its correction after the workout. */
  footer?: (exercise: TrainingPlanExercise) => ReactNode;
  /** Shows the workout without a way to change it. */
  readOnly?: boolean;
  disabled?: boolean;
}>;
