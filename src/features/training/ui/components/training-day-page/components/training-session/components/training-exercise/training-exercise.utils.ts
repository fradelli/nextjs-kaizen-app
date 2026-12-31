import type { TrainingDayExerciseDto } from "@/features/training/application/training-dto";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";
import {
  hasTrainingSetData,
  isTrainingSetPerformed,
} from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";

/** What the edge of an exercise card says: open, or how much was done when it was finished. */
export function trainingExerciseStatus(
  exercise: Pick<TrainingDayExerciseDto, "dose" | "loadApplicable">,
  sets: readonly TrainingSetDraft[],
  completed: boolean,
) {
  const performed = sets.filter((set) =>
    isTrainingSetPerformed(set, exercise.dose, exercise.loadApplicable),
  ).length;
  const status = !completed
    ? ("pending" as const)
    : performed === sets.length && sets.length > 0
      ? ("completed" as const)
      : performed > 0 || sets.some(hasTrainingSetData)
        ? ("partial" as const)
        : ("empty" as const);
  return { performed, status };
}

export const trainingExerciseStatusLabels = {
  pending: "exerciseOpen",
  completed: "exerciseComplete",
  partial: "exercisePartial",
  empty: "exerciseEmpty",
} as const;
