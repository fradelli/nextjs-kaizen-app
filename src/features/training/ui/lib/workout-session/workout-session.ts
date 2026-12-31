import type { CatalogOption } from "@/features/training/application/catalog.types";
import type {
  TrainingDayExerciseDto,
  TrainingDaySessionDto,
} from "@/features/training/application/training-dto";
import type {
  TrainingExerciseHistory,
  TrainingMeasurementType,
} from "@/features/training/domain/training-day.types";
import { resolveTrainingExercisePriorityLevel } from "@/features/training/domain/training-exercise-priority";
import { placeTrainingPlanBlocks } from "@/features/training/domain/training-plan-composition.rules";
import type {
  TrainingPlanExercise,
  TrainingPlanMeasure,
} from "@/features/training/domain/training-plan-composition.types";
import type { TrainingExerciseExecutionDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.types";
import { trainingExerciseDraftKey } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";

const doses: Readonly<
  Record<TrainingPlanMeasure, Readonly<{ unit: TrainingMeasurementType; scope: string }>>
> = {
  reps: { unit: "repetitions", scope: "total" },
  repsPerSide: { unit: "repetitions", scope: "each_side" },
  seconds: { unit: "seconds", scope: "total" },
  distance: { unit: "distance", scope: "total" },
  distanceTime: { unit: "distance_time", scope: "total" },
  contacts: { unit: "contacts", scope: "total" },
};

/** The part of a workout that its exercises do not say. */
export type WorkoutSessionBase = Pick<
  TrainingDaySessionDto,
  "sessionId" | "role" | "name" | "targetDurationMinutes"
>;

/**
 * An edited workout in the form the workout screen reads, so its table, totals, and muscle map
 * serve a program and a running workout alike. `known` keeps the history of the day's exercises;
 * `history` serves the others.
 */
export function toWorkoutSession(
  base: WorkoutSessionBase,
  exercises: readonly TrainingPlanExercise[],
  catalog: readonly CatalogOption[],
  known: readonly TrainingDayExerciseDto[] = [],
  history: readonly TrainingExerciseHistory[] = [],
): TrainingDaySessionDto {
  const options = new Map(catalog.map((option) => [option.exerciseId, option]));
  const recorded = new Map(known.map((exercise) => [exercise.exerciseId, exercise]));
  const places = placeTrainingPlanBlocks(exercises);
  return {
    shortDurationMinutes: null,
    intensity: null,
    notes: null,
    ...base,
    exercises: exercises.map((item, index) => {
      const place = places[index];
      const exercise = toExercise(
        item,
        index,
        options.get(item.exerciseId),
        recorded.get(item.exerciseId),
      );
      return {
        ...exercise,
        block: place && item.block ? { ...place, mode: item.block.mode } : null,
        history:
          exercise.history ??
          history.filter(
            (entry) =>
              entry.exerciseId === item.exerciseId &&
              entry.unit === exercise.dose.unit &&
              entry.scope === exercise.dose.scope &&
              entry.loadApplicable === exercise.loadApplicable,
          ),
      };
    }),
  };
}

function toExercise(
  item: TrainingPlanExercise,
  index: number,
  option: CatalogOption | undefined,
  known: TrainingDayExerciseDto | undefined,
): TrainingDayExerciseDto {
  const measure = option?.measure ?? "reps";
  const { unit, scope } = doses[measure];
  const first = item.sets.find((set) => set.kind === "work") ?? item.sets[0];
  const loadApplicable = option?.loadApplicable ?? known?.loadApplicable ?? true;
  return {
    cues: known?.cues ?? [],
    risks: known?.risks ?? null,
    history: known?.history,
    priorityLevel: resolveTrainingExercisePriorityLevel(item.priority),
    executionId: null,
    status: "pending",
    comment: null,
    revision: null,
    prescriptionId: item.id,
    exerciseId: item.exerciseId,
    name: option?.namePt ?? known?.name ?? item.exerciseId,
    ordinal: index + 1,
    prescribedSets: item.sets.length,
    prescribedText: "",
    restSeconds: first?.restSeconds ?? null,
    notes: item.notes,
    dose:
      !option && known
        ? known.dose
        : {
            sourceText: "",
            minimum: first?.targetMinimum ?? 0,
            maximum: first?.targetMaximum ?? 0,
            unit,
            scope,
            qualifier: null,
          },
    measurementType:
      !option && known ? known.measurementType : measure === "repsPerSide" ? "per_side" : unit,
    loadApplicable,
    loadUnit: known?.loadUnit ?? (loadApplicable ? "kg" : null),
    instructions: option?.instructions.length ? option.instructions : (known?.instructions ?? []),
    muscles: option?.muscles,
    sets: [],
  };
}

/** The prescription as if it were done, so totals and the muscle map show what is planned. */
export function plannedExecution(
  session: TrainingDaySessionDto,
  exercises: readonly TrainingPlanExercise[],
): Readonly<{ exercises: Record<string, TrainingExerciseExecutionDraft> }> {
  return {
    exercises: Object.fromEntries(
      exercises.map((item) => [
        trainingExerciseDraftKey("main", item.exerciseId),
        {
          sessionId: session.sessionId,
          exerciseId: item.exerciseId,
          role: "main" as const,
          completed: true,
          comment: "",
          sets: item.sets.map((set, index) => {
            const target = String(set.targetMinimum || set.targetMaximum);
            return {
              setNumber: index + 1,
              kind: set.kind,
              confirmed: true,
              value: target,
              leftValue: target,
              rightValue: target,
              durationSeconds: String(set.durationSeconds ?? ""),
              directionValues: {},
              // A set without a load still counts; it only adds no volume.
              loadKg: set.loadKg ?? "0",
            };
          }),
        },
      ]),
    ),
  };
}
