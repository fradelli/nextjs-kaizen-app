import type { RunStep } from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";

export type WorkoutRunEdit = Readonly<{
  editing: boolean;
  /** The changes made since the edit began, in order. */
  steps: readonly RunStep[];
  /** The exercises with those changes; absent until the workout runs. */
  exercises: readonly TrainingPlanExercise[] | undefined;
  /** Whether the person is saving, and still has to say where the changes apply. */
  asking: boolean;
  start: () => void;
  add: (step: RunStep) => void;
  save: () => void;
  /** Leaves the question and goes back to the edit. */
  keepEditing: () => void;
  /** Whether going back waits for the person to save or discard the changes. */
  leaving: boolean;
  /** Goes back, or asks first when there are changes; says whether it asked. */
  askToLeave: () => boolean;
  saveAndLeave: () => void;
  discardAndLeave: () => void;
  /** Ends the edit; changes that were not saved are lost. */
  close: () => void;
}>;
