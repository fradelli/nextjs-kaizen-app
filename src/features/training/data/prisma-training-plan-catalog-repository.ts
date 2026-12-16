import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type {
  TrainingEnvironment,
  TrainingExerciseHistory,
  TrainingPlanSnapshot,
  TrainingPlanSummarySnapshot,
} from "../domain/training-day.types";
import type {
  ActivateTrainingPlanVersionCommand,
  RenameTrainingPlanCommand,
  RenameTrainingWorkoutCommand,
  TrainingPlanManagementResult,
} from "../application/training-plan-management.types";
import type {
  TrainingExerciseHistoryRepository,
  TrainingPlanCatalogRepository,
  TrainingPlanManagementRepository,
} from "../application/training-repository";
import { mapPrismaTrainingPlan } from "./prisma-training.mapper";
import { readTrainingSessionNames, withTrainingSessionNames } from "./training-session-names";
import { trainingPlanInclude } from "./prisma-training-repository.types";
import { readTrainingExerciseHistory } from "./read-training-exercise-history";

type PlanReadClient = PrismaClient | Prisma.TransactionClient;

/** Training plans as the workspace sees them: names, versions, and the active choice. */
export class PrismaTrainingPlanCatalogRepository
  implements
    TrainingPlanCatalogRepository,
    TrainingPlanManagementRepository,
    TrainingExerciseHistoryRepository
{
  constructor(private readonly client: PrismaClient) {}

  listTrainingExerciseHistory(
    workspaceId: string,
    exerciseIds: readonly string[],
  ): Promise<readonly TrainingExerciseHistory[]> {
    return readTrainingExerciseHistory(this.client, { workspaceId, exerciseIds });
  }

  async listTrainingPlans(
    environment: TrainingEnvironment,
    workspaceId: string,
  ): Promise<readonly TrainingPlanSummarySnapshot[]> {
    // One query at a time: the driver adapter shares a connection between them.
    const activeVersionId = await findActiveTrainingPlanVersionId(this.client, environment);
    const saved = await this.client.trainingPlan.findMany({
      where: { workspaceId },
      select: { planId: true, currentVersionId: true },
    });
    const currentByPlan = new Map(saved.map((plan) => [plan.planId, plan.currentVersionId]));
    const plans = await this.client.trainingPlanVersion.findMany({
      where: visibleVersions(saved.map((plan) => plan.planId)),
      orderBy: [{ planId: "asc" }, { version: "asc" }],
      select: {
        id: true,
        planId: true,
        version: true,
        _count: {
          select: { trainingSessionDefinition_plan: { where: { assignmentRole: "main" } } },
        },
      },
    });
    const names = await this.client.trainingPlanName.findMany({
      where: { workspaceId },
      select: { planId: true, name: true },
    });
    const nameByPlan = new Map(names.map((entry) => [entry.planId, entry.name]));
    return Object.freeze(
      plans.map((plan) =>
        Object.freeze({
          databaseId: plan.id,
          planId: plan.planId,
          name: nameByPlan.get(plan.planId) ?? null,
          version: plan.version,
          workoutCount: plan._count.trainingSessionDefinition_plan,
          active: plan.id === activeVersionId,
          current: currentByPlan.get(plan.planId) === plan.id,
        }),
      ),
    );
  }

  async findTrainingPlanVersion(
    planVersionId: string,
    environment: TrainingEnvironment,
    workspaceId: string,
  ): Promise<Readonly<{ plan: TrainingPlanSnapshot; active: boolean }> | null> {
    const plan = await this.client.trainingPlanVersion.findUnique({
      where: { id: planVersionId },
      include: trainingPlanInclude,
    });
    if (!plan || !(await isVersionVisible(this.client, workspaceId, plan))) return null;
    const activeVersionId = await findActiveTrainingPlanVersionId(this.client, environment);
    const names = await readTrainingSessionNames(this.client, workspaceId);
    return Object.freeze({
      plan: mapPrismaTrainingPlan(withTrainingSessionNames(names, plan)),
      active: plan.id === activeVersionId,
    });
  }

  async renameTrainingPlan(
    input: RenameTrainingPlanCommand,
  ): Promise<TrainingPlanManagementResult> {
    const version = await this.client.trainingPlanVersion.findUnique({
      where: { id: input.planVersionId },
      select: { planId: true, importBatchId: true },
    });
    if (!version || !(await isVersionVisible(this.client, input.workspaceId, version)))
      return { status: "not_found" };
    const key = { workspaceId: input.workspaceId, planId: version.planId };
    const current = await this.client.trainingPlanName.findUnique({
      where: { workspaceId_planId: key },
      select: { name: true },
    });
    if (current?.name === input.name) return { status: "unchanged" };
    await this.client.trainingPlanName.upsert({
      where: { workspaceId_planId: key },
      create: { ...key, name: input.name },
      update: { name: input.name, updatedAt: new Date() },
    });
    return { status: "saved" };
  }

  async renameTrainingWorkout(
    input: RenameTrainingWorkoutCommand,
  ): Promise<TrainingPlanManagementResult> {
    const session = await this.client.trainingSessionDefinition.findUnique({
      where: {
        trainingPlanVersionId_sessionId: {
          trainingPlanVersionId: input.planVersionId,
          sessionId: input.sessionId,
        },
      },
      select: {
        name: true,
        assignmentRole: true,
        plan: { select: { planId: true, importBatchId: true } },
      },
    });
    // Only workouts are named here; a warm-up keeps the name of its plan.
    if (
      !session ||
      session.assignmentRole !== "main" ||
      !(await isVersionVisible(this.client, input.workspaceId, session.plan))
    )
      return { status: "not_found" };
    const key = {
      workspaceId: input.workspaceId,
      planId: session.plan.planId,
      sessionId: input.sessionId,
    };
    const current = await this.client.trainingSessionName.findUnique({
      where: { workspaceId_planId_sessionId: key },
      select: { name: true },
    });
    if ((current?.name ?? session.name) === input.name) return { status: "unchanged" };
    await this.client.trainingSessionName.upsert({
      where: { workspaceId_planId_sessionId: key },
      create: { ...key, name: input.name },
      update: { name: input.name, updatedAt: new Date() },
    });
    return { status: "saved" };
  }

  async activateTrainingPlanVersion(
    input: ActivateTrainingPlanVersionCommand,
  ): Promise<TrainingPlanManagementResult> {
    // The unique index on the current activation turns a concurrent switch into a retry.
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.client.$transaction(
          (transaction) => activateInTransaction(transaction, input),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        const code = readErrorCode(error);
        if (code !== "P2002" && code !== "P2034") throw error;
        if (attempt >= 2) return { status: "conflict" };
      }
    }
  }
}

async function activateInTransaction(
  transaction: Prisma.TransactionClient,
  input: ActivateTrainingPlanVersionCommand,
): Promise<TrainingPlanManagementResult> {
  const version = await transaction.trainingPlanVersion.findUnique({
    where: { id: input.planVersionId },
    select: { id: true, planId: true, importBatchId: true },
  });
  if (!version || !(await isVersionVisible(transaction, input.workspaceId, version)))
    return { status: "not_found" };
  const current = await transaction.planActivation.findFirst({
    where: { domain: "training", logicalEnvironment: input.environment, supersededAt: null },
    select: { id: true, trainingPlanVersionId: true },
  });
  if (current?.trainingPlanVersionId === version.id) return { status: "unchanged" };
  const activatedAt = new Date();
  if (current) {
    await transaction.planActivation.update({
      where: { id: current.id },
      data: { supersededAt: activatedAt },
    });
  }
  await transaction.planActivation.create({
    data: {
      domain: "training",
      logicalEnvironment: input.environment,
      trainingPlanVersionId: version.id,
      activatedAt,
    },
  });
  return { status: "saved" };
}

/** Imported compositions, and the compositions of the plans the workspace saved. */
function visibleVersions(savedPlanIds: readonly string[]): Prisma.TrainingPlanVersionWhereInput {
  return { OR: [{ importBatchId: { not: null } }, { planId: { in: [...savedPlanIds] } }] };
}

/** A composition written in the app belongs to the workspace that saved its plan. */
async function isVersionVisible(
  client: PlanReadClient,
  workspaceId: string | undefined,
  version: Readonly<{ planId: string; importBatchId: string | null }>,
): Promise<boolean> {
  if (version.importBatchId !== null) return true;
  if (!workspaceId) return false;
  const plan = await client.trainingPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId: version.planId } },
    select: { id: true },
  });
  return plan !== null;
}

async function findActiveTrainingPlanVersionId(
  client: PlanReadClient,
  environment: TrainingEnvironment,
): Promise<string | null> {
  const activation = await client.planActivation.findFirst({
    where: { domain: "training", logicalEnvironment: environment, supersededAt: null },
    orderBy: { activatedAt: "desc" },
    select: { trainingPlanVersionId: true },
  });
  return activation?.trainingPlanVersionId ?? null;
}

function readErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : null;
}
