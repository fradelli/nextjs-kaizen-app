import type { CatalogOption } from "@/features/training/application/catalog.types";
import type {
  TrainingPlanExercise,
  TrainingPlanSet,
  TrainingPlanWorkout,
} from "@/features/training/domain/training-plan-composition.types";

export function moveItem<T>(items: readonly T[], from: number, to: number): readonly T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const copy = [...items];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

export function makeSet(option: CatalogOption, previous?: TrainingPlanSet): TrainingPlanSet {
  const target =
    option.measure === "seconds"
      ? 30
      : option.measure === "distance" || option.measure === "distanceTime"
        ? 100
        : 10;
  return {
    ...(previous ?? {
      targetMinimum: target,
      targetMaximum: target,
      restSeconds: 90,
      loadKg: null,
      ...(option.measure === "distanceTime" ? { durationSeconds: 60 } : {}),
    }),
    id: crypto.randomUUID(),
    kind: "work",
  };
}

export function makeExercise(
  option: CatalogOption,
  previous?: TrainingPlanExercise,
): TrainingPlanExercise {
  return {
    id: crypto.randomUUID(),
    exerciseId: option.exerciseId,
    priority: previous?.priority ?? null,
    notes: previous?.notes ?? null,
    block: previous?.block ?? null,
    sets: previous
      ? previous.sets.map(({ durationSeconds, ...set }) => ({
          ...set,
          id: crypto.randomUUID(),
          loadKg: option.loadApplicable ? set.loadKg : null,
          ...(option.measure === "distanceTime" ? { durationSeconds: durationSeconds ?? 60 } : {}),
        }))
      : Array.from({ length: 3 }, () => makeSet(option)),
  };
}

/** Reusing a workout copies its structure, never another workout's identities or links. */
export function copyWorkout(workout: TrainingPlanWorkout, name: string): TrainingPlanWorkout {
  const blocks = new Map<string, string>();
  return {
    ...workout,
    id: crypto.randomUUID(),
    name,
    preparationIds: [],
    exercises: workout.exercises.map((item) => {
      if (item.block && !blocks.has(item.block.id)) blocks.set(item.block.id, crypto.randomUUID());
      return {
        ...item,
        id: crypto.randomUUID(),
        block: item.block ? { ...item.block, id: blocks.get(item.block.id)! } : null,
        sets: item.sets.map((set) => ({ ...set, id: crypto.randomUUID() })),
      };
    }),
  };
}

export function cycleTotals(
  workouts: readonly TrainingPlanWorkout[],
  catalog: readonly CatalogOption[],
) {
  const exercises = new Map(catalog.map((o) => [o.exerciseId, o]));
  const totals = new Map<string, { primary: number; secondary: number; inferred: boolean }>();
  for (const workout of workouts) {
    if (workout.role !== "main") continue;
    for (const item of workout.exercises) {
      const option = exercises.get(item.exerciseId);
      if (!option) continue;
      const count = item.sets.filter((s) => s.kind === "work").length;
      if (!count) continue;
      const primary = new Set(
        option.muscles.filter((m) => m.role === "principal").map((m) => m.group),
      );
      const secondary = option.muscles.filter((m) => m.role === "secundario").map((m) => m.group);
      for (const group of new Set([...primary, ...secondary])) {
        const value = totals.get(group) ?? { primary: 0, secondary: 0, inferred: false };
        if (primary.has(group)) value.primary += count;
        else value.secondary += count;
        value.inferred ||= option.muscles.some(
          (m) =>
            m.group === group &&
            m.inferred &&
            m.role === (primary.has(group) ? "principal" : "secundario"),
        );
        totals.set(group, value);
      }
    }
  }
  return Array.from(totals).sort(
    ([, a], [, b]) => b.primary - a.primary || b.secondary - a.secondary,
  );
}

/** The number a person typed, normalized; `null` when it is not a number. */
export function readSetNumber(typed: string, kind: "integer" | "decimal"): string | null {
  const text = typed.trim().replace(",", ".");
  if (text === "") return "";
  if (!(kind === "integer" ? /^\d+$/ : /^\d+(\.\d{1,3})?$/).test(text)) return null;
  return String(Number(text));
}

/** The target of a set as its one field shows it: `10`, or `8–12` for a range. */
export function formatSetTarget(
  set: Pick<TrainingPlanSet, "targetMinimum" | "targetMaximum">,
): string {
  return set.targetMinimum === set.targetMaximum
    ? String(set.targetMinimum)
    : `${set.targetMinimum}–${set.targetMaximum}`;
}

/** Reads `10`, `8-12`, or `8–12`; the smaller number is the minimum. `null` for anything else. */
export function readSetTarget(
  typed: string,
): Pick<TrainingPlanSet, "targetMinimum" | "targetMaximum"> | null {
  const match = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(typed.trim());
  if (!match) return null;
  const first = Number(match[1]);
  const second = Number(match[2] ?? match[1]);
  return { targetMinimum: Math.min(first, second), targetMaximum: Math.max(first, second) };
}

/** The sets whose dose and rest speak for the exercise: the work sets, or all without one. */
export function countedSets(sets: readonly TrainingPlanSet[]): readonly TrainingPlanSet[] {
  const work = sets.filter((set) => set.kind === "work");
  return work.length ? work : sets;
}

/** The smallest and the largest value, as one text; `null` without values. */
export function formatRange(values: readonly number[]): string | null {
  if (!values.length) return null;
  return formatSetTarget({
    targetMinimum: Math.min(...values),
    targetMaximum: Math.max(...values),
  });
}

/** The same rest after each counted set; warm-ups keep theirs. */
export function withRest(
  exercise: TrainingPlanExercise,
  restSeconds: number | null,
): TrainingPlanExercise {
  const counted = new Set(countedSets(exercise.sets).map((set) => set.id));
  return {
    ...exercise,
    sets: exercise.sets.map((set) => (counted.has(set.id) ? { ...set, restSeconds } : set)),
  };
}
