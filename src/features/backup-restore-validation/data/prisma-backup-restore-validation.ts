import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import { importVersionedPlanDefinitions } from "../../plan-definition-import/application/import-versioned-plan-definitions";
import { PrismaPlanDefinitionImportRepository } from "../../plan-definition-import/data/prisma-plan-definition-import-repository";
import { readPlanDefinitionsFromGit } from "../../plan-definition-import/data/read-plan-definitions-from-git";
import { validatePlanDefinitionSnapshot } from "../../plan-definition-import/data/validate-plan-definition-snapshot";
import type { PlanDefinitionSnapshot } from "../../plan-definition-import/domain/plan-definition-import.types";
import {
  findPlanDefinitionSource,
  findPlanDefinitionSourceByPath,
} from "../../plan-definition-import/domain/plan-definition-source.utils";
import { PrismaTrainingPlanCatalogRepository } from "../../training/data/prisma-training-plan-catalog-repository";
import { validatePersistedData } from "../../persisted-data-integrity/application/validate-persisted-data";
import { readPersistedDefinitionSnapshot } from "../../persisted-data-integrity/data/prisma-persisted-data-reader";
import { PrismaClient } from "@/generated/prisma/client";
import { BackupRestoreValidationError } from "../domain/backup-restore-validation.error";
import type {
  RecoveryCanaryIdentity,
  RecoverySnapshot,
} from "../domain/backup-restore-validation.types";
import { runSanitizedCommand } from "./backup-restore-process.utils";

export function createRecoveryPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    log: [],
  });
}

export async function deployRecoveryMigrations(
  repositoryRoot: string,
  connectionString: string,
): Promise<void> {
  await runSanitizedCommand(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    {
      cwd: repositoryRoot,
      environment: {
        ...process.env,
        APP_ENV: "local",
        DATABASE_URL: connectionString,
        DIRECT_URL: connectionString,
      },
      failureCode: "MIGRATION_FAILED",
    },
  );
}

export async function assertRecoveryMigrationsCurrent(
  repositoryRoot: string,
  connectionString: string,
): Promise<void> {
  await runSanitizedCommand(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "status"],
    {
      cwd: repositoryRoot,
      environment: {
        ...process.env,
        APP_ENV: "local",
        DATABASE_URL: connectionString,
        DIRECT_URL: connectionString,
      },
      failureCode: "VALIDATION_FAILED",
    },
  );
}

export async function assertRecoveryTargetEmpty(connectionString: string): Promise<void> {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    const result = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM pg_catalog.pg_tables WHERE schemaname = 'public'",
    );
    if (result.rows[0]?.count !== "0") throw new BackupRestoreValidationError("VALIDATION_FAILED");
  } catch (error) {
    if (error instanceof BackupRestoreValidationError) throw error;
    throw new BackupRestoreValidationError("VALIDATION_FAILED");
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function importCanonicalRecoverySource(
  client: PrismaClient,
  repositoryRoot: string,
): Promise<string> {
  const snapshot = await readPlanDefinitionsFromGit(repositoryRoot);
  // The import writes the training plans to a workspace that must already exist.
  const workspace = await client.workspace.create({ data: {} });
  await importVersionedPlanDefinitions(
    {
      readSnapshot: async () => snapshot,
      validateSnapshot: validatePlanDefinitionSnapshot,
      repository: new PrismaPlanDefinitionImportRepository(client, workspace.id),
    },
    "local",
  );
  await activateRecoveryTrainingPlan(client, workspace.id, snapshot);
  return snapshot.commit;
}

/**
 * The import no longer activates a training plan, because the person chooses it in the app. The
 * recovery source chooses the plan named by the training pointer through the same repository.
 */
async function activateRecoveryTrainingPlan(
  client: PrismaClient,
  workspaceId: string,
  snapshot: PlanDefinitionSnapshot,
): Promise<void> {
  const pointer = findPlanDefinitionSource(snapshot.sources, "training_pointer");
  const plan = pointer
    ? findPlanDefinitionSourceByPath(
        snapshot.sources,
        "training_plan",
        pointer.document.active_plan_path,
      )
    : undefined;
  if (!plan) throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const version = await client.trainingPlanVersion.findUnique({
    where: {
      workspaceId_planId_version: {
        workspaceId,
        planId: plan.document.plan_id,
        version: plan.document.version,
      },
    },
    select: { id: true },
  });
  if (!version) throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const result = await new PrismaTrainingPlanCatalogRepository(client).activateTrainingPlanVersion({
    workspaceId,
    planVersionId: version.id,
  });
  if (result.status !== "saved" && result.status !== "unchanged")
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
}

export async function createRecoveryCanary(client: PrismaClient): Promise<RecoveryCanaryIdentity> {
  const trainingActivation = await client.trainingPlanActivation.findFirst({
    where: { supersededAt: null },
  });
  // Records may use only the plans of their own workspace.
  const nutritionActivation = trainingActivation
    ? await client.nutritionPlanActivation.findFirst({
        where: { workspaceId: trainingActivation.workspaceId, supersededAt: null },
      })
    : null;
  if (!trainingActivation || !nutritionActivation)
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  const { workspaceId, trainingPlanVersionId } = trainingActivation;
  const { nutritionPlanVersionId } = nutritionActivation;
  const prescription = await client.trainingExerciseDefinition.findFirst({
    where: { trainingPlanVersionId },
    orderBy: [{ sessionDefinitionId: "asc" }, { ordinal: "asc" }],
  });
  const trainingSession = prescription
    ? await client.trainingSessionDefinition.findUnique({
        where: { id: prescription.sessionDefinitionId },
      })
    : undefined;
  const dayType = await client.nutritionDayTypeDefinition.findFirst({
    where: { nutritionPlanVersionId },
    orderBy: { ordinal: "asc" },
  });
  const dayTypeMeal = dayType
    ? await client.nutritionDayTypeMeal.findFirst({
        where: { nutritionPlanVersionId, dayTypeId: dayType.id },
        orderBy: { ordinal: "asc" },
      })
    : undefined;
  const meal = dayTypeMeal
    ? await client.mealDefinition.findUnique({ where: { id: dayTypeMeal.mealId } })
    : undefined;
  const option = meal
    ? await client.mealOptionDefinition.findFirst({
        where: {
          nutritionPlanVersionId,
          mealDefinitionId: meal.id,
        },
        orderBy: { ordinal: "asc" },
      })
    : undefined;
  if (!trainingSession || !prescription || !dayType || !meal || !option)
    throw new BackupRestoreValidationError("SOURCE_PREPARATION_FAILED");
  return client.$transaction(async (transaction) => {
    const civilDate = new Date("2026-09-15T00:00:00.000Z");
    const pairingRateLimit = await transaction.pairingRateLimit.create({
      data: {
        workspaceId,
        bucketKey: "global",
        windowStartedAt: civilDate,
        attemptCount: 1,
        expiresAt: new Date("2026-09-15T00:15:00.000Z"),
      },
    });
    const trainingAssignment = await transaction.dailyTrainingAssignment.create({
      data: {
        workspaceId,
        civilDate,
        kind: "training",
        trainingPlanVersionId,
        mainSessionId: trainingSession.id,
      },
    });
    const trainingExecution = await transaction.trainingExecution.create({
      data: {
        workspaceId,
        assignmentId: trainingAssignment.id,
        trainingPlanVersionId,
        status: "in_progress",
      },
    });
    const exerciseExecution = await transaction.trainingExerciseExecution.create({
      data: {
        workspaceId,
        trainingExecutionId: trainingExecution.id,
        trainingPlanVersionId,
        sessionDefinitionId: prescription.sessionDefinitionId,
        exerciseDefinitionId: prescription.id,
        role: "main",
        itemStatus: "pending",
      },
    });
    const setExecution = await transaction.trainingSetExecution.create({
      data: {
        workspaceId,
        exerciseExecutionId: exerciseExecution.id,
        setNumber: 1,
        status: "pending",
      },
    });
    const nutritionAssignment = await transaction.dailyNutritionAssignment.create({
      data: {
        workspaceId,
        civilDate,
        nutritionPlanVersionId,
        dayTypeId: dayType.id,
      },
    });
    const mealExecution = await transaction.mealExecution.create({
      data: {
        workspaceId,
        assignmentId: nutritionAssignment.id,
        nutritionPlanVersionId,
        mealDefinitionId: meal.id,
        optionDefinitionId: option.id,
        status: "followed_plan",
      },
    });
    return {
      workspaceId,
      pairingRateLimitId: pairingRateLimit.id,
      trainingAssignmentId: trainingAssignment.id,
      trainingExecutionId: trainingExecution.id,
      exerciseExecutionId: exerciseExecution.id,
      setExecutionId: setExecution.id,
      nutritionAssignmentId: nutritionAssignment.id,
      mealExecutionId: mealExecution.id,
    };
  });
}

export async function readRecoverySnapshot(
  client: PrismaClient,
  canary: RecoveryCanaryIdentity,
): Promise<RecoverySnapshot> {
  const entityCountEntries = await Promise.all([
    ["workspaces", await client.workspace.count()],
    ["pairingRateLimits", await client.pairingRateLimit.count()],
    ["importBatches", await client.importBatch.count()],
    ["planActivations", await client.planActivation.count()],
    ["exerciseDefinitions", await client.exerciseDefinition.count()],
    ["workspaceTrainingPlans", await client.trainingPlan.count()],
    ["trainingPlanActivations", await client.trainingPlanActivation.count()],
    ["trainingPlans", await client.trainingPlanVersion.count()],
    ["workspaceNutritionPlans", await client.nutritionPlan.count()],
    ["nutritionPlanActivations", await client.nutritionPlanActivation.count()],
    ["trainingSessions", await client.trainingSessionDefinition.count()],
    ["trainingPrescriptions", await client.trainingExerciseDefinition.count()],
    ["trainingAssignments", await client.dailyTrainingAssignment.count()],
    ["trainingExecutions", await client.trainingExecution.count()],
    ["exerciseExecutions", await client.trainingExerciseExecution.count()],
    ["setExecutions", await client.trainingSetExecution.count()],
    ["nutritionPlans", await client.nutritionPlanVersion.count()],
    ["nutritionDayTypes", await client.nutritionDayTypeDefinition.count()],
    ["meals", await client.mealDefinition.count()],
    ["mealOptions", await client.mealOptionDefinition.count()],
    ["dayTypeMeals", await client.nutritionDayTypeMeal.count()],
    ["nutritionAssignments", await client.dailyNutritionAssignment.count()],
    ["mealExecutions", await client.mealExecution.count()],
  ] as const);
  const workspaceCountEntries = await Promise.all([
    [
      "trainingPlans",
      await client.trainingPlan.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "trainingPlanActivations",
      await client.trainingPlanActivation.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "nutritionPlans",
      await client.nutritionPlan.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "nutritionPlanActivations",
      await client.nutritionPlanActivation.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "pairingRateLimits",
      await client.pairingRateLimit.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "trainingAssignments",
      await client.dailyTrainingAssignment.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "trainingExecutions",
      await client.trainingExecution.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "exerciseExecutions",
      await client.trainingExerciseExecution.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "setExecutions",
      await client.trainingSetExecution.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "nutritionAssignments",
      await client.dailyNutritionAssignment.count({ where: { workspaceId: canary.workspaceId } }),
    ],
    [
      "mealExecutions",
      await client.mealExecution.count({ where: { workspaceId: canary.workspaceId } }),
    ],
  ] as const);
  const trainingActivations = await client.trainingPlanActivation.findMany({
    where: { supersededAt: null },
    include: { version: true },
    orderBy: { workspaceId: "asc" },
  });
  const nutritionActivations = await client.nutritionPlanActivation.findMany({
    where: { supersededAt: null },
    include: { version: true },
    orderBy: { workspaceId: "asc" },
  });
  const canaryChecks = await Promise.all([
    client.workspace.findUnique({ where: { id: canary.workspaceId }, select: { id: true } }),
    client.pairingRateLimit.findUnique({
      where: { id: canary.pairingRateLimitId },
      select: { id: true },
    }),
    client.dailyTrainingAssignment.findUnique({
      where: { id: canary.trainingAssignmentId },
      select: { id: true },
    }),
    client.trainingExecution.findUnique({
      where: { id: canary.trainingExecutionId },
      select: { id: true },
    }),
    client.trainingExerciseExecution.findUnique({
      where: { id: canary.exerciseExecutionId },
      select: { id: true },
    }),
    client.trainingSetExecution.findUnique({
      where: { id: canary.setExecutionId },
      select: { id: true },
    }),
    client.dailyNutritionAssignment.findUnique({
      where: { id: canary.nutritionAssignmentId },
      select: { id: true },
    }),
    client.mealExecution.findUnique({
      where: { id: canary.mealExecutionId },
      select: { id: true },
    }),
  ]);
  return {
    entityCounts: Object.fromEntries(entityCountEntries),
    workspaceCounts: Object.fromEntries(workspaceCountEntries),
    activePlans: [
      ...trainingActivations.map(
        ({ workspaceId, version }) =>
          `training:${workspaceId}:${version.planId}:${version.version}`,
      ),
      ...nutritionActivations.map(
        ({ workspaceId, version }) =>
          `nutrition:${workspaceId}:${version.planId}:${version.version}`,
      ),
    ],
    canaryRows: canaryChecks.map((row, index) => `${index}:${row?.id ?? "missing"}`),
  };
}

export async function assertCanonicalRecoveryIntegrity(
  client: PrismaClient,
  repositoryRoot: string,
  commit: string,
): Promise<void> {
  const report = await validatePersistedData({
    readCanonicalSnapshot: () => readPlanDefinitionsFromGit(repositoryRoot, commit),
    readSnapshotAtCommit: (sourceCommit) =>
      readPlanDefinitionsFromGit(repositoryRoot, sourceCommit),
    validateCanonicalSnapshot: validatePlanDefinitionSnapshot,
    readPersistedSnapshot: () => readPersistedDefinitionSnapshot(client),
  });
  if (report.result !== "valid") throw new BackupRestoreValidationError("VALIDATION_FAILED");
}
