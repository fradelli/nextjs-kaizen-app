import { it, expect } from "vitest";
import {
  applyExercisePickerPreferencesChange as apply,
  parseExercisePickerPreferences as parse,
} from "./exercise-picker-preferences";

it("deduplicates selections and keeps a recent exercise first", () => {
  const initial = parse(null);
  const once = apply(initial, { kind: "used", exerciseIds: ["a", "a", "b"] });
  const twice = apply(once, { kind: "used", exerciseIds: ["b"] });
  expect(twice.recent).toEqual(["b", "a"]);
  expect(twice.frequent).toEqual({ a: 1, b: 2 });
  expect(initial.recent).toEqual([]);
});
it("removes a favorite without losing recent history", () => {
  const pref = apply(parse({}), { kind: "used", exerciseIds: ["a"] });
  const change = { kind: "favorite" as const, exerciseId: "a", favorite: true };
  expect(apply(apply(pref, change), { ...change, favorite: false })).toEqual(pref);
});
