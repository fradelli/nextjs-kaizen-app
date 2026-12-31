import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type {
  TrainingPlanComposition,
  TrainingPlanExercise,
} from "../domain/training-plan-composition.types";
import {
  compositionInclude,
  findNewestExerciseDefinitions,
  mapComposition,
  writeComposition,
} from "./prisma-training-plan-composition-repository";

type Tx = Prisma.TransactionClient;
export type StoredRunComposition = { workoutId: string; exercises: TrainingPlanExercise[] };

/**
 * On completion, keep what was done today as an immutable composition the activity points to,
 * with the composition it started from as `originalVersionId`. Then end the run.
 */
export async function completeWorkoutRun(
  tx: Tx,
  workspaceId: string,
  activityId: string,
): Promise<void> {
  const run = await tx.workoutRun.findUnique({ where: { workspaceId } });
  if (!run || run.activityId !== activityId) return;
  await tx.workoutRun.delete({ where: { workspaceId } });
  const stored = readRun(run.composition);
  if (!stored || run.revision === 0) return;
  const activity = await tx.trainingDayActivity.findUniqueOrThrow({
    where: { workspaceId_id: { workspaceId, id: activityId } },
    select: {
      trainingPlanVersionId: true,
      session: { select: { sessionId: true } },
      preparationSession: { select: { sessionId: true } },
    },
  });
  if (!activity.trainingPlanVersionId) return;
  const original = await tx.trainingPlanVersion.findUniqueOrThrow({
    where: { workspaceId_id: { workspaceId, id: activity.trainingPlanVersionId } },
    include: compositionInclude,
  });
  const composition = mapComposition(original, "", (_id, fallback) => fallback);
  const adjusted: TrainingPlanComposition = {
    ...composition,
    workouts: composition.workouts.map((w) =>
      w.id === stored.workoutId ? { ...w, exercises: stored.exercises } : w,
    ),
  };
  const created = await tx.trainingPlanVersion.create({
    data: {
      workspaceId,
      planId: original.planId,
      version: `run-${activityId}`,
      sourceStatus: "authored",
      sourceCreatedOn: original.sourceCreatedOn,
      sourceUpdatedOn: new Date(
        Math.max(original.sourceCreatedOn.getTime(), Date.parse(run.civilDate)),
      ),
      importBatchId: null,
      weeklySchedule: original.weeklySchedule ?? Prisma.DbNull,
      weeklyScheduleSha256: original.weeklyScheduleSha256,
    },
    select: { id: true },
  });
  const ids = adjusted.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId));
  await writeComposition(
    tx,
    { workspaceId, planVersionId: created.id },
    adjusted,
    await findNewestExerciseDefinitions(tx, ids),
  );
  const sessions = await tx.trainingSessionDefinition.findMany({
    where: { workspaceId, trainingPlanVersionId: created.id },
    select: { id: true, sessionId: true },
  });
  const sessionOf = (sessionId: string | undefined) =>
    sessions.find((s) => s.sessionId === sessionId)?.id ?? null;
  await tx.trainingDayActivity.update({
    where: { workspaceId_id: { workspaceId, id: activityId } },
    data: {
      originalVersionId: original.id,
      trainingPlanVersionId: created.id,
      sessionDefinitionId: sessionOf(activity.session?.sessionId),
      preparationSessionDefinitionId: sessionOf(activity.preparationSession?.sessionId),
    },
  });
}

export function readRun(value: Prisma.JsonValue | null): StoredRunComposition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { workoutId, exercises } = value as Record<string, unknown>;
  return typeof workoutId === "string" && Array.isArray(exercises)
    ? { workoutId, exercises: exercises as TrainingPlanExercise[] }
    : null;
}
