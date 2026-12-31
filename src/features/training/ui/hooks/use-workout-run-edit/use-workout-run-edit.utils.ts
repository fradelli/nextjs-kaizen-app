import type { RunStep } from "@/features/training/application/workout-run.types";

const lastValueWins = new Set(["editSet", "editRest", "moveSet", "moveExercise"]);

/** Adds a change to the edit. Repeating the last one, such as typing a rest again, replaces it. */
export function addRunStep(steps: readonly RunStep[], step: RunStep): readonly RunStep[] {
  const last = steps.at(-1)?.change;
  const { kind, exerciseId, setId } = step.change;
  const repeated =
    lastValueWins.has(kind) &&
    last?.kind === kind &&
    last.exerciseId === exerciseId &&
    last.setId === setId;
  return [...(repeated ? steps.slice(0, -1) : steps), step];
}
