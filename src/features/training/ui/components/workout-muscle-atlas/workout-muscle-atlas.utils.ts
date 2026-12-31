import { trainingExerciseDraftKey } from "../../hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { isTrainingSetPerformed } from "../../hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import type { CatalogMuscle } from "@/features/training/domain/catalog.types";
import {
  catalogMuscles,
  deltoidPortions,
  exerciseTargets,
  regions,
  type Targets,
} from "./workout-muscle-atlas.constants";
import type { AtlasProps, Muscle, MuscleScore } from "./workout-muscle-atlas.types";

export function summarizeWorkout({ session, draft }: AtlasProps) {
  const counts = new Map<Muscle, MuscleScore>();
  const missing = new Set<string>();
  let eligible = 0,
    mapped = 0,
    pending = 0;
  const seen = new Set<string>();
  for (const exercise of session.exercises) {
    const key = trainingExerciseDraftKey("main", exercise.exerciseId);
    const record = draft.exercises[key];
    if (
      session.role !== "main" ||
      exercise.status === "skipped" ||
      !record ||
      record.role !== "main" ||
      record.sessionId !== session.sessionId ||
      record.exerciseId !== exercise.exerciseId ||
      seen.has(key)
    )
      continue;
    seen.add(key);
    const targets = exerciseTargets.get(exercise.exerciseId) ?? catalogTargets(exercise.muscles);
    const sets = new Set<number>();
    for (const set of record.sets) {
      if (
        set.kind === "warmup" ||
        sets.has(set.setNumber) ||
        !isTrainingSetPerformed(set, exercise.dose, exercise.loadApplicable)
      )
        continue;
      sets.add(set.setNumber);
      if (!record.completed && !set.confirmed) {
        pending++;
        continue;
      }
      eligible++;
      if (!targets) {
        missing.add(exercise.name);
        continue;
      }
      mapped++;
      for (const muscle of new Set([...targets.primary, ...targets.secondary])) {
        const entry = counts.get(muscle) ?? { muscle, direct: 0, assisted: 0, score: 0 };
        if (targets.primary.includes(muscle)) entry.direct++;
        else entry.assisted++;
        entry.score = entry.direct + entry.assisted / 2;
        counts.set(muscle, entry);
      }
    }
  }
  const order = Object.keys(regions);
  const scores = [...counts.values()].sort(
    (a, b) => b.score - a.score || order.indexOf(a.muscle) - order.indexOf(b.muscle),
  );
  return { scores, eligible, mapped, pending, missing: [...missing] };
}

/** The groups a catalog exercise works; none when the figure draws none of its main muscles. */
export function catalogTargets(muscles: readonly CatalogMuscle[] = []): Targets | undefined {
  const groups = (role: CatalogMuscle["role"]) => [
    ...new Set(
      muscles
        .filter((muscle) => muscle.role === role)
        .flatMap(
          ({ name, portion }) =>
            (name === "Deltoide" && portion ? deltoidPortions[portion] : catalogMuscles[name]) ??
            [],
        ),
    ),
  ];
  const primary = groups("principal");
  return primary.length ? { primary, secondary: groups("secundario") } : undefined;
}

export function atlasLevel(score: number) {
  if (score <= 0) return 0;
  if (score <= 1) return 1;
  if (score <= 3) return 2;
  if (score <= 5) return 3;
  return 4;
}
