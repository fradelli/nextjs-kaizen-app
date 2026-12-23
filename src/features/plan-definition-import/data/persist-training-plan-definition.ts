import "server-only";
import { randomUUID } from "node:crypto";
import { compareVersionsFromNewest } from "../../training/application/list-training-plans";
import type {
  ImportTransaction,
  CreatedDefinitionCounts,
} from "./plan-definition-persistence.types";
import { recordCreatedDefinition, throwSourceConflict } from "./plan-definition-persistence.utils";
import type { PlanDefinitionSource } from "../domain/plan-definition-import.types";
import type { ExecutionMetadata } from "../domain/plan-definition-source.types";
import { resolveTrainingSessionAssignment } from "../domain/training-session-assignment.utils";
import { toPrismaDoseJson, mapTrainingPlanVersion } from "./plan-definition.mapper";
import { toPrismaJson } from "./plan-definition.mapper";
export async function persistTrainingPlanDefinition(
  tx: ImportTransaction,
  workspaceId: string,
  source: PlanDefinitionSource<"training_plan">,
  batchId: string,
  exercises: ReadonlyMap<string, string>,
  metadata: ExecutionMetadata,
  trainingSchedule: PlanDefinitionSource<"training_schedule"> | null,
  created: CreatedDefinitionCounts,
): Promise<string> {
  const plan = source.document;
  const existing = await tx.trainingPlanVersion.findUnique({
    where: {
      workspaceId_planId_version: { workspaceId, planId: plan.plan_id, version: plan.version },
    },
  });
  if (existing) {
    if (existing.importBatchId !== batchId) throwSourceConflict();
    if (
      trainingSchedule &&
      existing.weeklyScheduleSha256 &&
      existing.weeklyScheduleSha256 !== trainingSchedule.sha256
    )
      throwSourceConflict();
    if (trainingSchedule && !existing.weeklyScheduleSha256) {
      await tx.trainingPlanVersion.update({
        where: { id: existing.id },
        data: {
          weeklySchedule: toPrismaJson(trainingSchedule.document),
          weeklyScheduleSha256: trainingSchedule.sha256,
        },
      });
    }
    return existing.id;
  }
  const version = await tx.trainingPlanVersion.create({
    data: {
      ...mapTrainingPlanVersion(workspaceId, source, batchId),
      ...(trainingSchedule
        ? {
            weeklySchedule: toPrismaJson(trainingSchedule.document),
            weeklyScheduleSha256: trainingSchedule.sha256,
          }
        : {}),
    },
  });
  recordCreatedDefinition(created, "trainingPlans");
  await showImportedVersion(tx, version);
  for (const [sessionId, session] of Object.entries(plan.sessions)) {
    const assignment = resolveTrainingSessionAssignment(metadata, plan, sessionId);
    const definition = await tx.trainingSessionDefinition.create({
      data: {
        workspaceId,
        trainingPlanVersionId: version.id,
        sessionId,
        name: session.name,
        targetDurationMinutes: session.target_duration_minutes,
        shortDurationMinutes: session.short_version_target_minutes ?? null,
        intensity: session.intensity ?? null,
        notes: session.notes ?? null,
        assignmentRole: assignment.assignmentRole,
        compatiblePreparationSessionIds: assignment.compatiblePreparationSessionIds,
      },
    });
    recordCreatedDefinition(created, "trainingSessions");
    const blockByExerciseId = new Map(
      session.blocks?.flatMap((block, blockIndex) =>
        block.exercise_ids.map(
          (exerciseId, memberIndex) =>
            [
              exerciseId,
              {
                id: block.id,
                mode: block.mode,
                ordinal: blockIndex + 1,
                position: memberIndex + 1,
              },
            ] as const,
        ),
      ) ?? [],
    );
    for (const [index, item] of session.exercises.entries()) {
      const block = blockByExerciseId.get(item.exercise_id);
      const exerciseId = exercises.get(item.exercise_id);
      const dose = metadata.exercises
        .find((entry) => entry.exercise_id === item.exercise_id)
        ?.normalization_rule.prescriptions.find((entry) => entry.source_text === item.reps);
      if (!exerciseId || !dose) throwSourceConflict();
      await tx.trainingExerciseDefinition.create({
        data: {
          workspaceId,
          trainingPlanVersionId: version.id,
          sessionDefinitionId: definition.id,
          exerciseDefinitionId: exerciseId,
          ordinal: index + 1,
          sets: item.sets,
          prescribedText: item.reps,
          restSeconds: item.rest_seconds ?? null,
          priority: item.priority ?? null,
          notes: item.notes ?? null,
          blockId: block?.id ?? null,
          blockMode: block?.mode ?? null,
          blockOrdinal: block?.ordinal ?? null,
          blockPosition: block?.position ?? null,
          normalizedDose: toPrismaDoseJson(dose),
        },
      });
      recordCreatedDefinition(created, "trainingPrescriptions");
    }
  }
  return version.id;
}

/**
 * Point the plan at the version just imported when it is the newest one. A plan saved in the app
 * keeps its own composition, and an active plan keeps the active version.
 */
async function showImportedVersion(
  tx: ImportTransaction,
  version: Readonly<{ id: string; workspaceId: string; planId: string; version: string }>,
): Promise<void> {
  const { workspaceId, planId } = version;
  const plan = await tx.trainingPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { id: true, revision: true, currentVersion: { select: { version: true } } },
  });
  if (!plan) {
    await tx.trainingPlan.create({
      data: { id: randomUUID(), workspaceId, planId, currentVersionId: version.id, revision: 0 },
    });
    return;
  }
  if (plan.revision > 0 || compareVersionsFromNewest(version, plan.currentVersion) > 0) return;
  const active = await tx.trainingPlanActivation.findFirst({
    where: { workspaceId, supersededAt: null, version: { planId } },
    select: { id: true },
  });
  if (active) return;
  await tx.trainingPlan.update({
    where: { id: plan.id },
    data: { currentVersionId: version.id, updatedAt: new Date() },
  });
}
