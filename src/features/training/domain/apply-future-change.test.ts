import { it, expect } from "vitest";
import { applyFutureChange, applyFutureChanges } from "./apply-future-change";
import type { TrainingPlanExercise } from "./training-plan-composition.types";

const set = {
  id: "s",
  kind: "work" as const,
  targetMinimum: 8,
  targetMaximum: 12,
  loadKg: "25",
  restSeconds: 90,
};
const a: TrainingPlanExercise = {
  id: "a",
  exerciseId: "press",
  notes: null,
  priority: null,
  block: null,
  sets: [set],
};
const b = { ...a, id: "b", exerciseId: "squat" };
const input = {
  kind: "edit" as const,
  activityId: "today",
  startedAt: "now",
  civilDate: "2026-12-30",
  change: { kind: "editSet", exerciseId: "a", setId: "s" },
};
it("persists only the rest edit, excluding an earlier local load and order", () => {
  const temp = { ...a, sets: [{ ...set, loadKg: "30" }] };
  const next = [b, { ...temp, sets: [{ ...temp.sets[0]!, restSeconds: 60 }] }];
  expect(applyFutureChange([a, b], [b, temp], { ...input, next })).toEqual([
    { ...a, sets: [{ ...set, restSeconds: 60 }] },
    b,
  ]);
});
it("requires explicit consent for a temporary exercise before persisting its set", () => {
  const next = [{ ...a, sets: [{ ...set, loadKg: "35" }] }];
  expect(applyFutureChange([b], [a], { ...input, next })).toBeNull();
  expect(applyFutureChange([b], [a], { ...input, next, includeDependencies: true })).toEqual([
    b,
    ...next,
  ]);
});
it("keeps temporarily removed exercises when adding a new one", () => {
  expect(
    applyFutureChange([a], [], {
      ...input,
      next: [b],
      change: { kind: "addExercise", exerciseId: "b" },
    }),
  ).toEqual([a, b]);
});
it("keeps a copy beside its original in the program", () => {
  const copy = { ...a, id: "c", exerciseId: "fly" };
  expect(
    applyFutureChange([a, b], [a, b], {
      next: [a, copy, b],
      change: { kind: "addExercise", exerciseId: "c" },
    })?.map((item) => item.id),
  ).toEqual(["a", "c", "b"]);
});
it("applies the changes of one edit in order, each over the one before", () => {
  const added = { ...set, id: "t" };
  const first = [{ ...a, sets: [set, added] }];
  const second = [{ ...a, sets: [set, { ...added, restSeconds: 60 }] }];
  const third = [{ ...a, sets: [{ ...added, restSeconds: 60 }] }];
  const steps = [
    { next: first, change: { kind: "addSet", exerciseId: "a", setId: "t" } },
    { next: second, change: { kind: "editSet", exerciseId: "a", setId: "t" } },
    { next: third, change: { kind: "removeSet", exerciseId: "a", setId: "s" } },
  ];
  expect(applyFutureChanges([a, b], [a], steps)).toEqual([third[0], b]);
});
it("saves nothing when one change of the edit needs consent", () => {
  const steps = [
    { next: [a], change: { kind: "editSet", exerciseId: "a", setId: "s" } },
    { next: [a], change: { kind: "editSet", exerciseId: "gone", setId: "s" } },
  ];
  expect(applyFutureChanges([a], [a], steps)).toBeNull();
});
