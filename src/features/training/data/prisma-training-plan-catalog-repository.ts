import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { readPlanPositions, savePlanPositions } from "@/lib/db/plan-positions";
import type {
  TrainingExerciseHistory,
  TrainingPlanSnapshot,
  TrainingPlanSummarySnapshot,
} from "../domain/training-day.types";
import type {
  ActivateTrainingPlanVersionCommand,
  DeleteTrainingPlanCommand,
  OrderTrainingPlansCommand,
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
      select: { planId: true, currentVersionId: true, deletedAt: true, createdAt: true },
    });
    const currentByPlan = new Map(owned.map((plan) => [plan.planId, plan]));
    const deleted = owned.filter((plan) => plan.deletedAt).map((plan) => plan.planId);
    // A deleted plan leaves the list; its versions stay for the history that refers to them.
    const plans = await this.client.trainingPlanVersion.findMany({
      where: { workspaceId, planId: { notIn: deleted } },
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
    const positions = await readPlanPositions(this.client, { workspaceId, domain: "training" });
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
          current: currentByPlan.get(plan.planId)?.currentVersionId === plan.id,
          createdAt: currentByPlan.get(plan.planId)?.createdAt.getTime(),
          position: positions.get(plan.planId),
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
    if (!plan || (await isTrainingPlanDeleted(this.client, workspaceId, plan.planId))) return null;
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
    if (!version || (await isTrainingPlanDeleted(this.client, input.workspaceId, version.planId)))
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
        workspaceId: input.workspaceId,
      },
      select: { name: true, plan: { select: { planId: true } } },
    });
    // Main workouts and warm-ups are named the same way, by plan and session.
    if (
      !session ||
      (await isTrainingPlanDeleted(this.client, input.workspaceId, session.plan.planId))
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

  activateTrainingPlanVersion(
    input: ActivateTrainingPlanVersionCommand,
  ): Promise<TrainingPlanManagementResult> {
    return this.runActivation((transaction) => activateInTransaction(transaction, input));
  }

  orderTrainingPlans(input: OrderTrainingPlansCommand): Promise<TrainingPlanManagementResult> {
    const { workspaceId, planIds, activate } = input;
    return this.runActivation(async (transaction) => {
      await lockWorkspace(transaction, workspaceId);
      if (activate) {
        const result = await activateInTransaction(transaction, {
          workspaceId,
          planVersionId: activate,
        });
        if (result.status !== "saved" && result.status !== "unchanged") return result;
      }
      const owned = await transaction.trainingPlanVersion.findMany({
        where: { workspaceId, planId: { in: [...planIds] } },
        distinct: ["planId"],
        select: { planId: true },
      });
      const known = new Set(owned.map((plan) => plan.planId));
      await savePlanPositions(
        transaction,
        { workspaceId, domain: "training" },
        planIds.filter((planId) => known.has(planId)),
      );
      return { status: "saved" };
    });
  }

  private async runActivation(
    run: (transaction: Prisma.TransactionClient) => Promise<TrainingPlanManagementResult>,
  ): Promise<TrainingPlanManagementResult> {
    // The unique index on the current activation turns a concurrent switch into a retry.
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.client.$transaction(run, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        const code = readErrorCode(error);
        if (code !== "P2002" && code !== "P2034") throw error;
        if (attempt >= 2) return { status: "conflict" };
      }
    }
  }

  /**
   * Hide the plan and keep every row: recorded workouts, notes, and schedule entries keep reading
   * its versions. The workspace lock orders deletion and activation, so the active plan is never
   * deleted, even when both happen at once.
   */
  deleteTrainingPlan(input: DeleteTrainingPlanCommand): Promise<TrainingPlanManagementResult> {
    return this.client.$transaction(async (transaction) => {
      await lockWorkspace(transaction, input.workspaceId);
      const version = await transaction.trainingPlanVersion.findUnique({
        where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
        select: { planId: true },
      });
      if (!version) return { status: "not_found" };
      const plan = await transaction.trainingPlan.findUnique({
        where: { workspaceId_planId: { workspaceId: input.workspaceId, planId: version.planId } },
        select: { id: true, deletedAt: true },
      });
      if (!plan || plan.deletedAt) return { status: "not_found" };
      const active = await transaction.trainingPlanActivation.findFirst({
        where: { workspaceId: input.workspaceId, supersededAt: null },
        select: { version: { select: { planId: true } } },
      });
      if (active?.version.planId === version.planId) return { status: "active_plan" };
      const now = new Date();
      await transaction.trainingPlan.update({
        where: { id: plan.id },
        data: { deletedAt: now, updatedAt: now },
      });
      return { status: "saved" };
    });
  }
}

async function activateInTransaction(
  transaction: Prisma.TransactionClient,
  input: ActivateTrainingPlanVersionCommand,
): Promise<TrainingPlanManagementResult> {
  // The same lock as deletion orders the two.
  await lockWorkspace(transaction, input.workspaceId);
  const version = await transaction.trainingPlanVersion.findUnique({
    where: { workspaceId_id: { workspaceId: input.workspaceId, id: input.planVersionId } },
    select: { id: true, planId: true },
  });
  if (!version) return { status: "not_found" };
  // This serializable transaction reads from before the lock was granted, so a deletion that
  // committed while it waited is not seen. Writing the same value to the plan row makes PostgreSQL
  // refuse a row changed meanwhile; the activation then runs again and sees the deletion.
  const kept = await transaction.trainingPlan.updateMany({
    where: { workspaceId: input.workspaceId, planId: version.planId, deletedAt: null },
    data: { deletedAt: null },
  });
  if (
    kept.count === 0 &&
    (await isTrainingPlanDeleted(transaction, input.workspaceId, version.planId))
  )
    return { status: "not_found" };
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

/** A plan the person deleted; a plan with no row, never saved in the app, is not deleted. */
async function isTrainingPlanDeleted(
  client: PlanReadClient,
  workspaceId: string,
  planId: string,
): Promise<boolean> {
  const plan = await client.trainingPlan.findUnique({
    where: { workspaceId_planId: { workspaceId, planId } },
    select: { deletedAt: true },
  });
  return plan?.deletedAt != null;
}

async function lockWorkspace(transaction: Prisma.TransactionClient, workspaceId: string) {
  await transaction.$queryRaw`SELECT id FROM workspace WHERE id = ${workspaceId}::uuid FOR UPDATE`;
}

function readErrorCode(error: unknown): string | null {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : null;
}
