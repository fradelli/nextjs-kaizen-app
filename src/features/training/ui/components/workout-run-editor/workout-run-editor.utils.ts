import type { RunStep } from "@/features/training/application/workout-run.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import type { TrainingSetDraft } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.types";

/** The key of the actual values of one set: the stable IDs of its exercise and set. */
export function runSetKey(exerciseId: string, setId: string): string {
  return `${exerciseId}:${setId}`;
}

export function emptyRunSet(setNumber: number, kind: "warmup" | "work"): TrainingSetDraft {
  return {
    setNumber,
    kind,
    confirmed: false,
    value: "",
    leftValue: "",
    rightValue: "",
    directionValues: {},
    loadKg: "",
  };
}

/**
 * Keep the actuals of every set that still exists after an edit, by stable IDs.
 * A replaced exercise changes what its sets measure, so its actuals are dropped.
 */
export function remapRunSets(
  sets: Readonly<Record<string, TrainingSetDraft>>,
  next: readonly TrainingPlanExercise[],
  steps: readonly RunStep[] = [],
): Record<string, TrainingSetDraft> {
  const result: Record<string, TrainingSetDraft> = {};
  const replaced = new Set(
    steps.flatMap(({ change }) => (change.kind === "replaceExercise" ? [change.exerciseId] : [])),
  );
  for (const exercise of next) {
    if (replaced.has(exercise.id)) continue;
    exercise.sets.forEach((set, index) => {
      const current = sets[runSetKey(exercise.id, set.id)];
      if (current)
        result[runSetKey(exercise.id, set.id)] = {
          ...current,
          setNumber: index + 1,
          kind: set.kind,
        };
    });
  }
  return result;
}

/** Writes one measure a person typed into the actuals of a set. */
export function withMeasure(set: TrainingSetDraft, field: string, value: string): TrainingSetDraft {
  return field.startsWith("direction:")
    ? { ...set, directionValues: { ...set.directionValues, [field.slice(10)]: value } }
    : { ...set, [field]: value };
}
