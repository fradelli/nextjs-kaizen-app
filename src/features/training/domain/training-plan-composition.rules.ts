import type {
  TrainingPlanComposition,
  TrainingPlanCompositionIssue,
  TrainingPlanExercise,
  TrainingPlanExerciseRules,
  TrainingPlanExerciseSummary,
  TrainingPlanSet,
  TrainingPlanWorkout,
} from "./training-plan-composition.types";

/** Limits sized well above the largest imported plan: 7 workouts, 8 items, and 5 sets. */
export const trainingPlanLimits = Object.freeze({
  nameLength: 80,
  workouts: 20,
  exercisesPerWorkout: 30,
  setsPerExercise: 12,
  notesLength: 2000,
  labelLength: 80,
  durationMinutes: 600,
  target: 100_000,
  restSeconds: 3600,
  durationSeconds: 86_400,
});

const itemIdPattern = /^[A-Za-z0-9_.:-]{1,80}$/;
const loadPattern = /^(\d{1,7})(?:\.(\d{1,3}))?$/;

/** The composition as it is stored: trimmed text, blank text as `null`, and canonical loads. */
export function normalizeTrainingPlanComposition(
  composition: TrainingPlanComposition,
): TrainingPlanComposition {
  return Object.freeze({
    name: normalizeName(composition.name),
    workouts: Object.freeze(composition.workouts.map(normalizeWorkout)),
  });
}

/** Every reason the composition cannot be saved; empty when it can. */
export function validateTrainingPlanComposition(
  composition: TrainingPlanComposition,
  exercises: ReadonlyMap<string, TrainingPlanExerciseRules>,
): readonly TrainingPlanCompositionIssue[] {
  const issues: TrainingPlanCompositionIssue[] = [];
  const report = (
    itemId: string | null,
    field: string,
    code: TrainingPlanCompositionIssue["code"],
  ) => issues.push(Object.freeze({ itemId, field, code }));
  const identities = new Set<string>();
  const identify = (id: string) => {
    if (!itemIdPattern.test(id)) report(id || null, "id", id ? "invalid" : "required");
    else if (identities.has(id)) report(id, "id", "duplicate");
    identities.add(id);
  };

  validateName(composition.name, null, report);
  if (composition.workouts.length > trainingPlanLimits.workouts)
    report(null, "workouts", "too_many");
  const roles = new Map(composition.workouts.map((workout) => [workout.id, workout.role]));
  for (const workout of composition.workouts) {
    identify(workout.id);
    validateWorkout(workout, roles, report);
    if (workout.exercises.length > trainingPlanLimits.exercisesPerWorkout)
      report(workout.id, "exercises", "too_many");
    validateBlocks(workout.exercises, report);
    for (const exercise of workout.exercises) {
      identify(exercise.id);
      const rules = exercises.get(exercise.exerciseId);
      if (!rules) report(exercise.id, "exerciseId", "unknown");
      validateOptionalText(
        exercise.priority,
        trainingPlanLimits.labelLength,
        exercise.id,
        "priority",
        report,
      );
      validateOptionalText(
        exercise.notes,
        trainingPlanLimits.notesLength,
        exercise.id,
        "notes",
        report,
      );
      if (exercise.sets.length === 0) report(exercise.id, "sets", "required");
      if (exercise.sets.length > trainingPlanLimits.setsPerExercise)
        report(exercise.id, "sets", "too_many");
      for (const set of exercise.sets) {
        identify(set.id);
        validateSet(set, rules, report);
      }
    }
  }
  return Object.freeze(issues);
}

/**
 * Block order and position of each exercise item: consecutive items with the same block ID form
 * one block. Items without a block get `null`.
 */
export function placeTrainingPlanBlocks(
  exercises: readonly TrainingPlanExercise[],
): readonly (Readonly<{ ordinal: number; position: number }> | null)[] {
  let ordinal = 0;
  let previousBlockId: string | null = null;
  let position = 0;
  return exercises.map((exercise) => {
    if (!exercise.block) {
      previousBlockId = null;
      return null;
    }
    if (exercise.block.id === previousBlockId) position += 1;
    else {
      ordinal += 1;
      position = 1;
    }
    previousBlockId = exercise.block.id;
    return Object.freeze({ ordinal, position });
  });
}

/**
 * The per-exercise prescription the workout screen reads: the dose range across the work sets
 * (all sets when none is a work set) and the rest after the first work set.
 */
export function summarizeTrainingPlanSets(
  sets: readonly TrainingPlanSet[],
): TrainingPlanExerciseSummary {
  const work = sets.filter((set) => set.kind === "work");
  const counted = work.length > 0 ? work : sets;
  const minimum = Math.min(...counted.map((set) => set.targetMinimum));
  const maximum = Math.max(...counted.map((set) => set.targetMaximum));
  return Object.freeze({
    sets: sets.length,
    prescribedText: minimum === maximum ? String(minimum) : `${minimum}-${maximum}`,
    minimum,
    maximum,
    restSeconds: counted[0]?.restSeconds ?? null,
  });
}

/**
 * Sets of an imported exercise item, which prescribes the same dose and rest for all its sets
 * and no target load. Their IDs derive from the item, so reading twice gives the same IDs.
 */
export function deriveImportedTrainingPlanSets(
  input: Readonly<{
    exerciseItemId: string;
    sets: number;
    minimum: number;
    maximum: number;
    restSeconds: number | null;
  }>,
): readonly TrainingPlanSet[] {
  return Object.freeze(
    Array.from({ length: input.sets }, (_, index) =>
      Object.freeze({
        id: `${input.exerciseItemId}:${index + 1}`,
        kind: "work" as const,
        targetMinimum: input.minimum,
        targetMaximum: input.maximum,
        loadKg: null,
        restSeconds: input.restSeconds,
      }),
    ),
  );
}

/** Plan order: workouts saved in the app by position, then imported ones by session ID. */
export function compareTrainingSessionsInPlanOrder(
  left: Readonly<{ ordinal: number | null; sessionId: string }>,
  right: Readonly<{ ordinal: number | null; sessionId: string }>,
): number {
  if (left.ordinal !== null && right.ordinal !== null && left.ordinal !== right.ordinal)
    return left.ordinal - right.ordinal;
  if (left.ordinal !== null && right.ordinal === null) return -1;
  if (left.ordinal === null && right.ordinal !== null) return 1;
  if (left.sessionId === right.sessionId) return 0;
  return left.sessionId < right.sessionId ? -1 : 1;
}

function normalizeWorkout(workout: TrainingPlanWorkout): TrainingPlanWorkout {
  return Object.freeze({
    id: workout.id,
    role: workout.role,
    name: normalizeName(workout.name),
    targetDurationMinutes: workout.targetDurationMinutes,
    shortDurationMinutes: workout.shortDurationMinutes,
    intensity: normalizeOptionalText(workout.intensity),
    notes: normalizeOptionalText(workout.notes),
    preparationIds: Object.freeze([...workout.preparationIds]),
    exercises: Object.freeze(workout.exercises.map(normalizeExercise)),
  });
}

function normalizeExercise(exercise: TrainingPlanExercise): TrainingPlanExercise {
  return Object.freeze({
    id: exercise.id,
    exerciseId: exercise.exerciseId,
    priority: normalizeOptionalText(exercise.priority),
    notes: normalizeOptionalText(exercise.notes),
    block: exercise.block
      ? Object.freeze({ id: exercise.block.id, mode: exercise.block.mode })
      : null,
    sets: Object.freeze(
      exercise.sets.map((set) =>
        Object.freeze({
          id: set.id,
          kind: set.kind,
          targetMinimum: set.targetMinimum,
          targetMaximum: set.targetMaximum,
          loadKg: normalizeLoad(set.loadKg),
          restSeconds: set.restSeconds,
          // Only measured sets carry a time, so older compositions keep their shape.
          ...(set.durationSeconds != null ? { durationSeconds: set.durationSeconds } : {}),
        }),
      ),
    ),
  });
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function normalizeOptionalText(value: string | null): string | null {
  const text = value?.trim() ?? "";
  return text ? text : null;
}

/** `"42,50"` and `"042.5"` both become `"42.5"`; anything else is kept for validation to reject. */
function normalizeLoad(value: string | null): string | null {
  const text = value?.trim().replace(",", ".") ?? "";
  if (!text) return null;
  const match = loadPattern.exec(text);
  if (!match) return text;
  const whole = String(Number(match[1]));
  const fraction = (match[2] ?? "").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

type Report = (
  itemId: string | null,
  field: string,
  code: TrainingPlanCompositionIssue["code"],
) => void;

function validateName(name: string, itemId: string | null, report: Report): void {
  if (!name) report(itemId, "name", "required");
  else if (name.length > trainingPlanLimits.nameLength) report(itemId, "name", "invalid");
}

function validateOptionalText(
  value: string | null,
  maximum: number,
  itemId: string,
  field: string,
  report: Report,
): void {
  if (value !== null && value.length > maximum) report(itemId, field, "invalid");
}

function validateWorkout(
  workout: TrainingPlanWorkout,
  roles: ReadonlyMap<string, TrainingPlanWorkout["role"]>,
  report: Report,
): void {
  validateName(workout.name, workout.id, report);
  if (workout.role !== "main" && workout.role !== "preparation")
    report(workout.id, "role", "invalid");
  if (!isWholeNumberBetween(workout.targetDurationMinutes, 1, trainingPlanLimits.durationMinutes))
    report(workout.id, "targetDurationMinutes", "invalid");
  if (
    workout.shortDurationMinutes !== null &&
    !isWholeNumberBetween(workout.shortDurationMinutes, 1, trainingPlanLimits.durationMinutes)
  )
    report(workout.id, "shortDurationMinutes", "invalid");
  validateOptionalText(
    workout.intensity,
    trainingPlanLimits.labelLength,
    workout.id,
    "intensity",
    report,
  );
  validateOptionalText(workout.notes, trainingPlanLimits.notesLength, workout.id, "notes", report);
  const preparations = new Set(workout.preparationIds);
  if (
    preparations.size !== workout.preparationIds.length ||
    (workout.role !== "main" && preparations.size > 0) ||
    [...preparations].some((id) => roles.get(id) !== "preparation")
  )
    report(workout.id, "preparationIds", "invalid");
}

function validateBlocks(exercises: readonly TrainingPlanExercise[], report: Report): void {
  const closed = new Set<string>();
  let currentId: string | null = null;
  let currentMode: string | null = null;
  let size = 0;
  for (const exercise of exercises) {
    const block = exercise.block;
    if (!block) {
      if (currentId) closed.add(currentId);
      currentId = null;
      continue;
    }
    if (block.id === currentId) {
      size += 1;
      if (block.mode !== currentMode) report(exercise.id, "block", "invalid");
    } else {
      if (currentId) closed.add(currentId);
      if (closed.has(block.id)) report(exercise.id, "block", "invalid");
      currentId = block.id;
      currentMode = block.mode;
      size = 1;
    }
    if (
      !itemIdPattern.test(block.id) ||
      (block.mode !== "single" && block.mode !== "alternating") ||
      (block.mode === "single" && size > 1) ||
      (block.mode === "alternating" && size > 2)
    )
      report(exercise.id, "block", "invalid");
  }
}

function validateSet(
  set: TrainingPlanSet,
  rules: TrainingPlanExerciseRules | undefined,
  report: Report,
): void {
  if (set.kind !== "warmup" && set.kind !== "work") report(set.id, "kind", "invalid");
  if (!isWholeNumberBetween(set.targetMinimum, 1, trainingPlanLimits.target))
    report(set.id, "targetMinimum", "invalid");
  if (
    !isWholeNumberBetween(set.targetMaximum, 1, trainingPlanLimits.target) ||
    set.targetMaximum < set.targetMinimum
  )
    report(set.id, "targetMaximum", "invalid");
  if (set.loadKg !== null) {
    if (!loadPattern.test(set.loadKg)) report(set.id, "loadKg", "invalid");
    else if (rules && !rules.loadApplicable) report(set.id, "loadKg", "not_applicable");
  }
  if (
    set.restSeconds !== null &&
    !isWholeNumberBetween(set.restSeconds, 0, trainingPlanLimits.restSeconds)
  )
    report(set.id, "restSeconds", "invalid");
  // Distance with time needs the time of each set; every other measure takes none.
  const duration = set.durationSeconds ?? null;
  if (duration === null) {
    if (rules?.measure === "distanceTime") report(set.id, "durationSeconds", "required");
  } else if (!isWholeNumberBetween(duration, 1, trainingPlanLimits.durationSeconds))
    report(set.id, "durationSeconds", "invalid");
  else if (rules && rules.measure !== "distanceTime")
    report(set.id, "durationSeconds", "not_applicable");
}

function isWholeNumberBetween(value: number, minimum: number, maximum: number): boolean {
  return Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}
