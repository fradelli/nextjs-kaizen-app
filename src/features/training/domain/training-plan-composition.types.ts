export type TrainingPlanSetKind = "warmup" | "work";
export type TrainingPlanWorkoutRole = "main" | "preparation";
export type TrainingPlanBlockMode = "single" | "alternating";

/** One prescribed set: its type, dose range, target load, and rest after it. */
export type TrainingPlanSet = Readonly<{
  id: string;
  kind: TrainingPlanSetKind;
  targetMinimum: number;
  targetMaximum: number;
  /** Decimal kilograms, such as `"42.5"`; `null` leaves the load to the workout. */
  loadKg: string | null;
  restSeconds: number | null;
  /** Time of a set measured by distance and time; absent or `null` for other measures. */
  durationSeconds?: number | null;
}>;

/** How the sets of an exercise are measured; the target fields hold this measure. */
export type TrainingPlanMeasure =
  "reps" | "repsPerSide" | "seconds" | "distance" | "distanceTime" | "contacts";

export type TrainingPlanExercise = Readonly<{
  id: string;
  exerciseId: string;
  priority: string | null;
  notes: string | null;
  block: Readonly<{ id: string; mode: TrainingPlanBlockMode }> | null;
  sets: readonly TrainingPlanSet[];
}>;

export type TrainingPlanWorkout = Readonly<{
  id: string;
  role: TrainingPlanWorkoutRole;
  name: string;
  targetDurationMinutes: number;
  shortDurationMinutes: number | null;
  intensity: string | null;
  notes: string | null;
  /** Warm-ups suggested before a main workout, by workout ID. */
  preparationIds: readonly string[];
  exercises: readonly TrainingPlanExercise[];
}>;

/** Everything a plan prescribes, in plan order. */
export type TrainingPlanComposition = Readonly<{
  name: string;
  workouts: readonly TrainingPlanWorkout[];
}>;

export type TrainingPlanExerciseRules = Readonly<{
  loadApplicable: boolean;
  /** Absent for a rule that predates measured sets; it then accepts no set duration. */
  measure?: TrainingPlanMeasure;
}>;

export type TrainingPlanCompositionIssue = Readonly<{
  /** The workout, exercise item, or set the issue is about; `null` for the plan itself. */
  itemId: string | null;
  field: string;
  code: "required" | "invalid" | "duplicate" | "too_many" | "unknown" | "not_applicable";
}>;

/** What the workout screen reads from an exercise item until it reads each set. */
export type TrainingPlanExerciseSummary = Readonly<{
  sets: number;
  prescribedText: string;
  minimum: number;
  maximum: number;
  restSeconds: number | null;
}>;
