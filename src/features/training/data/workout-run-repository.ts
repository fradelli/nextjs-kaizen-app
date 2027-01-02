import "server-only";

import { randomUUID } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import { type PrismaClient } from "@/generated/prisma/client";
import { getDatabaseClient } from "@/lib/db/client";
import type { RecordedRun, RunInput, RunResult } from "../application/workout-run.types";
import { applyFutureChanges } from "../domain/apply-future-change";
import { definitionMeasurementTypes } from "../domain/catalog-profile";
import {
  normalizeTrainingPlanComposition,
  validateTrainingPlanComposition,
} from "../domain/training-plan-composition.rules";
import type {
  TrainingPlanComposition,
  TrainingPlanExercise,
  TrainingPlanExerciseRules,
  TrainingPlanMeasure,
} from "../domain/training-plan-composition.types";
import { readRun, type StoredRunComposition } from "./complete-workout-run";
import {
  compositionInclude,
  findNewestExerciseDefinitions,
  mapComposition,
  moveScheduledWorkouts,
  saveLockedComposition,
  workoutResumeHref,
} from "./prisma-training-plan-composition-repository";

type Tx = Prisma.TransactionClient;
type Interval = { startedAt: string; endedAt: string | null };

export type CurrentRun = Readonly<{
  activityId: string;
  civilDate: string;
  resumeHref: string;
  /** The program of the running workout. */
  planId: string | null;
  recorded: RecordedRun;
}>;

/** The workout in progress, or `null` when none runs. */
export async function getCurrentRun(
  workspaceId: string,
  client: PrismaClient = getDatabaseClient(),
): Promise<CurrentRun | null> {
  const run = await client.workoutRun.findUnique({
    where: { workspaceId },
  });
  if (!run) return null;
  const activity = await client.trainingDayActivity.findFirst({
    where: { workspaceId, id: run.activityId },
    select: { plan: { select: { planId: true } } },
  });
  return {
    activityId: run.activityId,
    civilDate: run.civilDate,
    resumeHref: workoutResumeHref(run.civilDate, run.activityId),
    planId: activity?.plan?.planId ?? null,
    recorded: {
      startedAt: run.startedAt.toISOString(),
      paused: run.paused,
      intervals: readIntervals(run.intervals),
      revision: run.revision,
      exercises: readRun(run.composition)?.exercises ?? null,
    },
  };
}

/**
 * Start the run of an activity inside the caller's transaction, which holds the workspace lock.
 * The run that already belongs to the activity is returned as it is.
 */
export async function startWorkoutRun(
  tx: Tx,
  input: Readonly<{
    workspaceId: string;
    activityId: string;
    civilDate: string;
    planRevision: number | null;
    startedAt: string;
  }>,
): Promise<
  | Readonly<{ status: "started"; revision: number; exercises: readonly TrainingPlanExercise[] }>
  | Readonly<{ status: "locked"; resumeHref: string }>
  | Readonly<{ status: "changed" }>
  | Readonly<{ status: "invalid" }>
> {
  const { workspaceId, activityId, civilDate, planRevision, startedAt } = input;
  const run = await tx.workoutRun.findUnique({ where: { workspaceId } });
  if (run && run.activityId !== activityId)
    return { status: "locked", resumeHref: workoutResumeHref(run.civilDate, run.activityId) };
  if (run)
    return {
      status: "started",
      revision: run.revision,
      exercises: readRun(run.composition)?.exercises ?? [],
    };
  if (!(await adoptCurrentComposition(tx, workspaceId, activityId, planRevision)))
    return { status: "changed" };
  const activity = await tx.trainingDayActivity.findFirst({
    where: { workspaceId, id: activityId },
    select: { trainingPlanVersionId: true, session: { select: { sessionId: true } } },
  });
  if (!activity?.trainingPlanVersionId) return { status: "invalid" };
  const composition = await readVersion(tx, workspaceId, activity.trainingPlanVersionId);
  const workout = composition.workouts.find((w) => w.id === activity.session?.sessionId);
  if (!workout) return { status: "invalid" };
  const stored: StoredRunComposition = {
    workoutId: workout.id,
    exercises: [...workout.exercises],
  };
  await tx.workoutRun.create({
    data: {
      workspaceId,
      activityId,
      civilDate,
      startedAt: new Date(startedAt),
      composition: stored as unknown as Prisma.InputJsonValue,
      revision: 0,
      intervals: [{ startedAt, endedAt: null }],
    },
  });
  return { status: "started", revision: 0, exercises: stored.exercises };
}

/** Apply one lifecycle step of the workspace's workout run. */
export function updateRun(
  client: PrismaClient,
  workspaceId: string,
  input: RunInput,
): Promise<RunResult> {
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM workspace WHERE id = ${workspaceId}::uuid FOR UPDATE`;
    return updateLocked(tx, workspaceId, input, new Date());
  });
}

async function updateLocked(
  tx: Tx,
  workspaceId: string,
  input: RunInput,
  now: Date,
): Promise<RunResult> {
  const activity = await tx.trainingDayActivity.findFirst({
    where: { workspaceId, id: input.activityId, deletedAt: null },
    select: {
      civilDate: true,
      status: true,
      trainingPlanVersionId: true,
      session: { select: { sessionId: true } },
    },
  });
  if (
    !activity?.trainingPlanVersionId ||
    !activity.session ||
    activity.civilDate.toISOString().slice(0, 10) !== input.civilDate ||
    activity.status === "completed" ||
    activity.status === "skipped"
  )
    return { status: "invalid" };
  const run = await tx.workoutRun.findUnique({ where: { workspaceId } });
  if (!run) return { status: "invalid" };
  if (run.activityId !== input.activityId) return { status: "locked" };
  const stored = readRun(run.composition);
  const intervals = readIntervals(run.intervals);

  if (input.kind === "discard") {
    // Future changes were already saved to the plan and stay there.
    await tx.workoutRun.delete({ where: { workspaceId } });
    return { status: "ok" };
  }
  if (input.kind === "pause" || input.kind === "resume") {
    const pausing = input.kind === "pause";
    if (run.paused === pausing)
      return { status: "ok", revision: run.revision, exercises: stored?.exercises };
    const last = intervals.at(-1);
    const next = pausing
      ? intervals.map((i) => (i === last ? { ...i, endedAt: now.toISOString() } : i))
      : [...intervals, { startedAt: now.toISOString(), endedAt: null }];
    await tx.workoutRun.update({
      where: { workspaceId },
      data: { paused: pausing, intervals: next },
    });
    return { status: "ok", revision: run.revision, exercises: stored?.exercises };
  }

  // edit
  const { steps, scope } = input;
  if (!stored || !steps?.length || !scope) return { status: "invalid" };
  if (input.revision !== run.revision) return { status: "conflict", revision: run.revision };
  const next = await validExercises(tx, steps.at(-1)!.next);
  if (!next) return { status: "invalid" };
  if (scope === "future") {
    const saved = await saveFuture(tx, workspaceId, activity.trainingPlanVersionId, stored, {
      steps,
      includeDependencies: input.includeDependencies,
    });
    if (saved !== "ok") return { status: saved };
  }
  const revision = run.revision + 1;
  const updated = await tx.workoutRun.updateMany({
    where: { workspaceId, revision: run.revision },
    data: {
      revision,
      composition: {
        workoutId: stored.workoutId,
        exercises: next,
      } as unknown as Prisma.InputJsonValue,
    },
  });
  if (updated.count === 0) return { status: "conflict" };
  return { status: "ok", revision, exercises: next };
}

/**
 * A workout starts from its program as it is now, even when it was scheduled before a save.
 * Answers `false` when the program is no longer at the revision the browser showed.
 */
async function adoptCurrentComposition(
  tx: Tx,
  workspaceId: string,
  activityId: string,
  planRevision: number | null,
): Promise<boolean> {
  const activity = await tx.trainingDayActivity.findFirst({
    where: { workspaceId, id: activityId },
    select: { plan: { select: { planId: true } } },
  });
  if (!activity?.plan) return true;
  const { planId } = activity.plan;
  const plan = await tx.trainingPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { currentVersionId: true, deletedAt: true, revision: true },
  });
  if (!plan || plan.deletedAt) return true;
  if (planRevision !== null && plan.revision !== planRevision) return false;
  await moveScheduledWorkouts(tx, {
    workspaceId,
    planId,
    planVersionId: plan.currentVersionId,
    activityId,
  });
  return true;
}

/** Write the changes into the active plan's current composition of the same workout. */
async function saveFuture(
  tx: Tx,
  workspaceId: string,
  runVersionId: string,
  stored: StoredRunComposition,
  edit: Required<Pick<RunInput, "steps">> & Pick<RunInput, "includeDependencies">,
): Promise<"ok" | "invalid" | "dependency" | "conflict"> {
  const runPlan = await tx.trainingPlanVersion.findUnique({
    where: { workspaceId_id: { workspaceId, id: runVersionId } },
    select: { planId: true },
  });
  const plan = runPlan
    ? await tx.trainingPlan.findUnique({
        where: { workspaceId_planId: { workspaceId, planId: runPlan.planId } },
        select: { planId: true, revision: true, currentVersionId: true, deletedAt: true },
      })
    : null;
  if (!plan || plan.deletedAt) return "invalid";
  const current = await readVersion(tx, workspaceId, plan.currentVersionId);
  const workout = current.workouts.find((w) => w.id === stored.workoutId);
  if (!workout) return "dependency";
  const exercises = applyFutureChanges(
    workout.exercises,
    stored.exercises,
    edit.steps,
    edit.includeDependencies,
  );
  if (!exercises) return "dependency";
  const name = await tx.trainingPlanName.findUnique({
    where: { workspaceId_planId: { workspaceId, planId: plan.planId } },
    select: { name: true },
  });
  const composition = normalizeTrainingPlanComposition({
    name: name?.name ?? current.name,
    workouts: current.workouts.map((w) => (w.id === workout.id ? { ...w, exercises } : w)),
  });
  if (!(await isValid(tx, composition))) return "invalid";
  const result = await saveLockedComposition(tx, {
    workspaceId,
    planId: plan.planId,
    expectedRevision: plan.revision,
    idempotencyKey: randomUUID(),
    composition,
  });
  return result.status === "saved" ? "ok" : result.status === "conflict" ? "conflict" : "invalid";
}

async function readVersion(
  tx: Tx,
  workspaceId: string,
  id: string,
): Promise<TrainingPlanComposition> {
  const version = await tx.trainingPlanVersion.findUniqueOrThrow({
    where: { workspaceId_id: { workspaceId, id } },
    include: compositionInclude,
  });
  return mapComposition(version, "", (_id, fallback) => fallback);
}

async function validExercises(
  tx: Tx,
  exercises: readonly TrainingPlanExercise[],
): Promise<TrainingPlanExercise[] | null> {
  const composition = normalizeTrainingPlanComposition({
    name: "run",
    workouts: [
      {
        id: "run",
        role: "main",
        name: "run",
        targetDurationMinutes: 60,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        preparationIds: [],
        exercises,
      },
    ],
  });
  return (await isValid(tx, composition, true)) ? [...composition.workouts[0]!.exercises] : null;
}

async function isValid(
  tx: Tx,
  composition: TrainingPlanComposition,
  exercisesOnly = false,
): Promise<boolean> {
  const ids = composition.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId));
  const definitions = await findNewestExerciseDefinitions(tx, ids);
  const rules = new Map<string, TrainingPlanExerciseRules>(
    [...definitions.values()].map((d) => [
      d.exerciseId,
      { loadApplicable: d.loadApplicable, measure: measureOf(d.measurementType) },
    ]),
  );
  const issues = validateTrainingPlanComposition(composition, rules);
  // The placeholder workout of a run edit is not checked, only its exercises.
  return (
    (exercisesOnly ? issues.filter((i) => i.itemId !== null && i.itemId !== "run") : issues)
      .length === 0
  );
}

function measureOf(type: string): TrainingPlanMeasure | undefined {
  return (Object.entries(definitionMeasurementTypes) as [TrainingPlanMeasure, string][]).find(
    ([, v]) => v === type,
  )?.[0];
}

function readIntervals(value: Prisma.JsonValue): Interval[] {
  return Array.isArray(value) ? (value as unknown as Interval[]) : [];
}
