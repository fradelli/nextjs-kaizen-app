import type {
  TrainingPlanExercise as Exercise,
  TrainingPlanSet,
} from "./training-plan-composition.types";

/** One structural change of a running workout, with the list it produced. */
export type FutureChange = Readonly<{
  next?: readonly Exercise[];
  change?: Readonly<{ kind: string; exerciseId: string; setId?: string }>;
  includeDependencies?: boolean;
}>;

type Identified = { id: string };
function move<T extends Identified>(base: readonly T[], next: readonly T[], id: string) {
  const rest = base.filter((item) => item.id !== id);
  const item = base.find((item) => item.id === id);
  const index = next.findIndex((item) => item.id === id);
  if (!item || index < 0) return null;
  const anchor = next.slice(index + 1).find((n) => rest.some((r) => r.id === n.id));
  rest.splice(anchor ? rest.findIndex((r) => r.id === anchor.id) : rest.length, 0, item);
  return rest;
}

// Copy only fields changed by this interaction. A previous temporary load, for
// example, must survive locally without becoming part of a later rest edit.
function patchSet(
  base: TrainingPlanSet,
  old: TrainingPlanSet,
  next: TrainingPlanSet,
): TrainingPlanSet {
  const patch = Object.fromEntries(
    (
      [
        "kind",
        "targetMinimum",
        "targetMaximum",
        "loadKg",
        "durationSeconds",
        "restSeconds",
      ] as const
    )
      .filter((key) => old[key] !== next[key])
      .map((key) => [key, next[key]]),
  );
  return { ...base, ...patch };
}

/** Applies the changes of one edit in order; `null` when one of them needs the person's consent. */
export function applyFutureChanges(
  base: readonly Exercise[],
  before: readonly Exercise[],
  steps: readonly Pick<Required<FutureChange>, "next" | "change">[],
  includeDependencies = false,
): readonly Exercise[] | null {
  let saved: readonly Exercise[] | null = base;
  let current = before;
  for (const step of steps) {
    saved = applyFutureChange(saved, current, { ...step, includeDependencies });
    if (!saved) return null;
    current = step.next;
  }
  return saved;
}

export function applyFutureChange(
  base: readonly Exercise[],
  before: readonly Exercise[],
  input: FutureChange,
): readonly Exercise[] | null {
  const { next, change, includeDependencies } = input;
  if (!next || !change) return null;
  const { kind, exerciseId: id, setId } = change;
  const old = before.find((e) => e.id === id);
  const saved = base.find((e) => e.id === id);
  const edited = next.find((e) => e.id === id);
  if (kind === "addExercise") {
    const added = next.filter((e) => !before.some((b) => b.id === e.id));
    if (!added.some((e) => e.id === id)) return null;
    // A copy enters beside its original; an exercise added at the end stays at the end.
    return added.reduce<readonly Exercise[]>(
      (list, item) => move(list, next, item.id) ?? list,
      [...base, ...added],
    );
  }
  if (!old) return null;
  if (kind === "removeExercise") return base.filter((e) => e.id !== id);
  if (!edited) return null;
  const put = (item: Exercise) =>
    saved ? base.map((e) => (e.id === id ? item : e)) : [...base, item];
  if (!saved || saved.exerciseId !== old.exerciseId) {
    if (!includeDependencies) return null;
    return kind === "moveExercise" ? move(put(edited), next, id) : put(edited);
  }
  switch (kind) {
    case "notes":
      return put({ ...saved, notes: edited.notes });
    case "moveExercise":
      return move(base, next, id);
    case "editRest": {
      // One rest for many sets: only the rests this change touched reach the program.
      const rests = new Map(
        edited.sets
          .filter((s) => old.sets.some((o) => o.id === s.id && o.restSeconds !== s.restSeconds))
          .map((s) => [s.id, s.restSeconds]),
      );
      return put({
        ...saved,
        sets: saved.sets.map((s) =>
          rests.has(s.id) ? { ...s, restSeconds: rests.get(s.id)! } : s,
        ),
      });
    }
    case "replaceExercise": {
      // Preserve the program's prescription when replacing after a temporary edit.
      if (
        old.sets.length !== saved.sets.length ||
        old.sets.some((s, i) => s.id !== saved.sets[i]?.id || s.loadKg !== saved.sets[i]?.loadKg)
      )
        return includeDependencies ? put(edited) : null;
      return put({
        ...saved,
        exerciseId: edited.exerciseId,
        sets: saved.sets.map((s, i) => ({
          ...s,
          id: edited.sets[i]?.id ?? s.id,
          loadKg: edited.sets[i]?.loadKg ?? null,
          durationSeconds: edited.sets[i]?.durationSeconds ?? null,
        })),
      });
    }
  }
  if (!setId) return null;
  const sets = saved.sets;
  const current = sets.find((s) => s.id === setId);
  const prior = old.sets.find((s) => s.id === setId);
  const updated = edited.sets.find((s) => s.id === setId);
  if (kind === "removeSet") return put({ ...saved, sets: sets.filter((s) => s.id !== setId) });
  if (!updated) return null;
  if (kind === "addSet" || (!current && includeDependencies)) {
    if (current) return null;
    const added = move([...sets, updated], edited.sets, setId);
    return added ? put({ ...saved, sets: added }) : null;
  }
  if (!prior || !current) return null;
  if (kind === "editSet")
    return put({
      ...saved,
      sets: sets.map((s) => (s.id === setId ? patchSet(s, prior, updated) : s)),
    });
  if (kind === "moveSet") {
    const moved = move(sets, edited.sets, setId);
    return moved ? put({ ...saved, sets: moved }) : null;
  }
  return null;
}
