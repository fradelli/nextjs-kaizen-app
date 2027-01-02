import type {
  TrainingActivityDto,
  TrainingDayExerciseDto,
} from "@/features/training/application/training-dto";
import { createTrainingSetDrafts } from "../use-training-exercise-draft/use-training-exercise-draft.utils";
import { TRAINING_ACTIVITY_DRAFT_PREFIX } from "./use-training-activity-draft.constants";
import type {
  RecordedRun,
  RunInput,
  RunResult,
} from "@/features/training/application/workout-run.types";
import type { WorkoutStarted } from "@/features/training/application/workout-activity.types";
import {
  remapRunSets,
  runSetKey,
} from "@/features/training/ui/lib/workout-run-sets/workout-run-sets";
import type {
  TrainingActivityExecutionDraft,
  TrainingExerciseExecutionDraft,
  TrainingWorkoutSource,
} from "./use-training-activity-draft.types";

export function trainingActivityDraftKey(civilDate: string, activityId: string): string {
  return `${TRAINING_ACTIVITY_DRAFT_PREFIX}${civilDate}:${activityId}`;
}

export function trainingExerciseDraftKey(role: "main" | "preparation", exerciseId: string): string {
  return `${role}:${exerciseId}`;
}

export function initialTrainingExerciseDraft(
  sessionId: string,
  role: "main" | "preparation",
  exercise: TrainingDayExerciseDto,
): TrainingExerciseExecutionDraft {
  return {
    sessionId,
    exerciseId: exercise.exerciseId,
    role,
    completed: exercise.status === "completed" || exercise.status === "skipped",
    comment: exercise.comment ?? "",
    sets: createTrainingSetDrafts(exercise),
  };
}

export function startTrainingActivityDraft(
  activity: TrainingActivityDto,
  civilDate: string,
  now: string,
): TrainingActivityExecutionDraft {
  const exercises: Record<string, TrainingExerciseExecutionDraft> = {};
  for (const session of [
    activity.structured?.preparation ?? activity.preparationSession,
    activity.structured?.main,
  ]) {
    if (!session || (session.role !== "main" && session.role !== "preparation")) continue;
    for (const exercise of session.exercises) {
      exercises[trainingExerciseDraftKey(session.role, exercise.exerciseId)] =
        initialTrainingExerciseDraft(session.sessionId, session.role, exercise);
    }
  }
  return {
    version: 1,
    activityName: activity.name,
    activityId: activity.id,
    civilDate,
    expectedRevision: activity.revision,
    status: "in_progress",
    startedAt: now,
    intervals: [{ startedAt: now, endedAt: null }],
    exercises,
  };
}

export function trainingActivityDraftTimerInput(draft: TrainingActivityExecutionDraft) {
  const accumulatedActiveSeconds = draft.intervals.reduce(
    (total, interval) =>
      total +
      (interval.endedAt
        ? Math.max(
            0,
            Math.floor((Date.parse(interval.endedAt) - Date.parse(interval.startedAt)) / 1000),
          )
        : 0),
    0,
  );
  return {
    accumulatedActiveSeconds,
    currentIntervalStartedAt:
      draft.status === "in_progress"
        ? (draft.intervals.findLast((interval) => interval.endedAt === null)?.startedAt ?? null)
        : null,
  };
}

export function resumePersistedTrainingActivityDraft(
  activity: TrainingActivityDto,
  civilDate: string,
): TrainingActivityExecutionDraft | null {
  if (
    (activity.status !== "in_progress" && activity.status !== "paused") ||
    !activity.startedAt ||
    !activity.intervals?.length
  )
    return null;

  const initial = startTrainingActivityDraft(activity, civilDate, activity.startedAt);
  return {
    ...initial,
    status: activity.status,
    intervals: activity.intervals,
  };
}

/** The stored execution of an activity, whatever its revision. Throws when storage is unavailable. */
export function readStoredTrainingActivityDraft(
  storage: Storage,
  civilDate: string,
  activityId: string,
): TrainingActivityExecutionDraft | null {
  const raw = storage.getItem(trainingActivityDraftKey(civilDate, activityId));
  if (!raw) return null;
  try {
    const stored: unknown = JSON.parse(raw);
    return isTrainingActivityDraft(stored, activityId, civilDate) ? stored : null;
  } catch {
    // A corrupt entry does not represent an active execution.
    return null;
  }
}

export function isTrainingActivityDraft(
  value: unknown,
  activityId: string,
  civilDate: string,
): value is TrainingActivityExecutionDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<TrainingActivityExecutionDraft>;
  return (
    draft.version === 1 &&
    draft.activityId === activityId &&
    draft.civilDate === civilDate &&
    (draft.status === "in_progress" || draft.status === "paused") &&
    typeof draft.startedAt === "string" &&
    Number.isFinite(Date.parse(draft.startedAt)) &&
    Array.isArray(draft.intervals) &&
    draft.intervals.length > 0 &&
    typeof draft.expectedRevision === "number" &&
    typeof draft.exercises === "object" &&
    draft.exercises !== null
  );
}

/** The draft with the run copied from the saved workout, until the server records the start. */
export function withLocalRun(
  draft: TrainingActivityExecutionDraft,
  { exercises, planRevision, ...workout }: TrainingWorkoutSource,
  created = false,
): TrainingActivityExecutionDraft {
  return {
    ...draft,
    workout: {
      planId: workout.planId,
      planVersionId: workout.planVersionId,
      workoutId: workout.workoutId,
    },
    start: { planRevision, ...(created ? { created } : {}) },
    run: { revision: 0, exercises, sets: {} },
  };
}

/** The draft of a workout another device started: its clock and exercises, without its sets. */
export function resumeRecordedRun(
  activity: TrainingActivityDto,
  civilDate: string,
  workout: TrainingWorkoutSource,
  { startedAt, paused, intervals, revision, exercises }: RecordedRun,
): TrainingActivityExecutionDraft {
  const draft = withLocalRun(startTrainingActivityDraft(activity, civilDate, startedAt), workout);
  return {
    ...draft,
    start: undefined,
    status: paused ? "paused" : "in_progress",
    intervals,
    run: { revision, exercises: exercises ?? workout.exercises, sets: {} },
  };
}

/** Ends the run on the server. Answers `null` when there was no answer, so it may still run. */
export function discardRecordedRun(
  { activityId, civilDate, startedAt }: TrainingActivityExecutionDraft,
  runAction: (input: RunInput) => Promise<RunResult>,
): Promise<RunResult | null> {
  return runAction({ activityId, civilDate, startedAt, kind: "discard" }).catch(() => null);
}

/** A workout an older build started without its run: its records move to the run by position. */
export function withOlderRun(
  draft: TrainingActivityExecutionDraft,
  source: TrainingWorkoutSource,
): TrainingActivityExecutionDraft {
  if (draft.run) return draft;
  const sets: Record<string, TrainingExerciseExecutionDraft["sets"][number]> = {};
  const completed: Record<string, boolean> = {};
  for (const item of source.exercises) {
    const record = draft.exercises[trainingExerciseDraftKey("main", item.exerciseId)];
    if (!record) continue;
    if (record.completed) completed[item.id] = true;
    item.sets.forEach((set, index) => {
      const recorded = record.sets[index];
      if (recorded)
        sets[runSetKey(item.id, set.id)] = { ...recorded, setNumber: index + 1, kind: set.kind };
    });
  }
  const started = withLocalRun(draft, { ...source, planRevision: null });
  return { ...started, run: { ...started.run!, sets, completed } };
}

/** The draft as the server recorded it: its activity, its revision, and every record it had. */
export function withRecordedStart(
  draft: TrainingActivityExecutionDraft,
  started: WorkoutStarted,
): TrainingActivityExecutionDraft {
  const { exercises, revision } = started.run;
  const before = new Map(draft.run?.exercises.map((item) => [item.id, item.exerciseId]));
  // A program that changed may have another exercise in the same item, whose records do not apply.
  const replaced = exercises
    .filter((item) => before.has(item.id) && before.get(item.id) !== item.exerciseId)
    .map((item) => ({
      next: exercises,
      change: { kind: "replaceExercise", exerciseId: item.id },
    }));
  const { preparation } = started;
  const warmup = preparation?.exercises.map((exercise) => {
    const key = trainingExerciseDraftKey("preparation", exercise.exerciseId);
    const record = draft.exercises[key];
    return [
      key,
      record?.sessionId === preparation.sessionId
        ? record
        : initialTrainingExerciseDraft(preparation.sessionId, "preparation", exercise),
    ] as const;
  });
  return {
    ...draft,
    start: undefined,
    activityId: started.activityId,
    civilDate: started.civilDate,
    expectedRevision: started.activityRevision,
    exercises: {
      ...Object.fromEntries(
        Object.entries(draft.exercises).filter(([, item]) => item.role === "main"),
      ),
      ...Object.fromEntries(warmup ?? []),
    },
    run: {
      ...draft.run,
      revision,
      exercises,
      sets: remapRunSets(draft.run?.sets ?? {}, exercises, replaced),
    },
  };
}
