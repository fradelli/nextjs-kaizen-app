import { describe, expect, it } from "vitest";

import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import { emptyRunSet, remapRunSets, runSetKey } from "./workout-run-editor.utils";

const set = (id: string) => ({
  id,
  kind: "work" as const,
  targetMinimum: 8,
  targetMaximum: 10,
  loadKg: null,
  restSeconds: 60,
});
const exercise = (id: string, sets: string[], exerciseId = "squat"): TrainingPlanExercise => ({
  id,
  exerciseId,
  priority: null,
  notes: null,
  block: null,
  sets: sets.map(set),
});
const logged = (value: string) => ({ ...emptyRunSet(1, "work"), value, confirmed: true });

describe("remapRunSets", () => {
  const sets = {
    [runSetKey("a", "s1")]: logged("10"),
    [runSetKey("a", "s2")]: logged("9"),
    [runSetKey("b", "s3")]: logged("5"),
  };

  it("keeps unaffected sets and renumbers moved ones", () => {
    const result = remapRunSets(
      sets,
      [exercise("a", ["s2", "s1"]), exercise("b", ["s3"])],
      [{ next: [], change: { kind: "moveSet", exerciseId: "a" } }],
    );
    expect(result[runSetKey("a", "s2")]).toMatchObject({ value: "9", setNumber: 1 });
    expect(result[runSetKey("a", "s1")]).toMatchObject({ value: "10", setNumber: 2 });
    expect(result[runSetKey("b", "s3")]?.value).toBe("5");
  });

  it("drops removed sets and the actuals of a replaced exercise", () => {
    expect(remapRunSets(sets, [exercise("a", ["s1"])])).toEqual({
      [runSetKey("a", "s1")]: { ...logged("10"), setNumber: 1 },
    });
    const replaced = remapRunSets(
      sets,
      [exercise("a", ["s1", "s2"], "lunge"), exercise("b", ["s3"])],
      [
        { next: [], change: { kind: "replaceExercise", exerciseId: "a" } },
        { next: [], change: { kind: "editRest", exerciseId: "b" } },
      ],
    );
    expect(Object.keys(replaced)).toEqual([runSetKey("b", "s3")]);
  });
});
