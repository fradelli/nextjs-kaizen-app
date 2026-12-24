import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type {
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

  async listTrainingPlans(workspaceId: string): Promise<readonly TrainingPlanSummarySnapshot[]> {
    // One query at a time: the driver adapter shares a connection between them.
    const activeVersionId = await findActiveTrainingPlanVersionId(this.client, workspaceId);
    const owned = await this.client.trainingPlan.findMany({
      where: { workspaceId },
      select: { planId: true, currentVersionId: true },
    });
    const currentByPlan = new Map(owned.map((plan) => [plan.planId, plan.currentVersionId]));
    const plans = await this.client.trainingPlanVersion.findMany({
      where: { workspaceId },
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
    workspaceId: string,
  ): Promise<Readonly<{ plan: TrainingPlanSnapshot; active: boolean }> | null> {
    const plan = await this.client.trainingPlanVersion.findUnique({
      where: { workspaceId_id: { workspaceId, id: planVersionId } },
      include: trainingPlanInclude,
    });
    if (!plan) return null;
    const activeVersionId = await findActiveTrainingPlanVersionId(this.client, workspaceId);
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
      where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
      select: { planId: true },
    });
    if (!version) return { status: "not_found" };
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
        workspaceId: input.workspaceId,
      },
      select: { name: true, plan: { select: { planId: true } } },
    });
    // Main workouts and warm-ups are named the same way, by plan and session.
    if (!session) return { status: "not_found" };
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
    where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
    select: { id: true, planId: true },
  });
  if (!version) return { status: "not_found" };
  const current = await transaction.trainingPlanActivation.findFirst({
    where: { workspaceId: input.workspaceId, supersededAt: null },
    select: { id: true, trainingPlanVersionId: true },
  });
  if (current?.trainingPlanVersionId === version.id) return { status: "unchanged" };
  const activatedAt = new Date();
  if (current) {
    await transaction.trainingPlanActivation.update({
      where: { id: current.id },
      data: { supersededAt: activatedAt },
    });
  }
  await transaction.trainingPlanActivation.create({
    data: {
      workspaceId: input.workspaceId,
      trainingPlanVersionId: version.id,
      activatedAt,
    },
  });
  // A plan never saved in the app shows the version that was activated last.
  await transaction.trainingPlan.updateMany({
    where: {
      workspaceId: input.workspaceId,
      planId: version.planId,
      revision: 0,
      currentVersionId: { not: version.id },
    },
    data: { currentVersionId: version.id, updatedAt: activatedAt },
  });
  return { status: "saved" };
}

async function findActiveTrainingPlanVersionId(
  client: PlanReadClient,
  workspaceId: string,
): Promise<string | null> {
  const activation = await client.trainingPlanActivation.findFirst({
    where: { workspaceId, supersededAt: null },
    select: { trainingPlanVersionId: true },
  });
  return activation?.trainingPlanVersionId ?? null;
}

function readErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : null;
}
