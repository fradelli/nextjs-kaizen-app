import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import {
  deleteTrainingWorkout,
  linkTrainingWarmup,
} from "@/features/training/application/edit-training-plan-workouts";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

const workout = (id: string, role: "main" | "preparation", preparationIds: string[] = []) => ({
  id,
  role,
  name: id,
  targetDurationMinutes: 30,
  shortDurationMinutes: null,
  intensity: null,
  notes: null,
  preparationIds,
  exercises: [],
});

async function savePlan(client: Client, workspaceId: string, name: string) {
  const saved = await new PrismaTrainingPlanCompositionRepository(client).saveTrainingPlan({
    workspaceId,
    planId: randomUUID(),
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition: {
      name,
      workouts: [
        workout("main-a", "main"),
        workout("main-b", "main"),
        workout("warmup", "preparation"),
      ],
    },
  });
  if (saved.status !== "saved") throw new Error(saved.status);
  return saved.planVersionId;
}

describe("plan deletion with PostgreSQL", () => {
  it("refuses the active training plan and another workspace, and hides an imported plan everywhere", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);
      const workspaceId = fixture.workspace.id;
      const remove = (planVersionId: string, inWorkspace = workspaceId) =>
        repository.deleteTrainingPlan({ workspaceId: inWorkspace, planVersionId });

      await repository.activateTrainingPlanVersion({
        workspaceId,
        planVersionId: fixture.trainingPlan.id,
      });
      // Any version of the active plan stands for it.
      await expect(remove(fixture.otherTrainingPlan.id)).resolves.toEqual({
        status: "active_plan",
      });
      const other = await savePlan(client, workspaceId, "Viagem");
      await repository.activateTrainingPlanVersion({ workspaceId, planVersionId: other });

      await expect(remove(fixture.trainingPlan.id, fixture.anotherWorkspace.id)).resolves.toEqual({
        status: "not_found",
      });
      await expect(remove(randomUUID())).resolves.toEqual({ status: "not_found" });
      await expect(remove(fixture.trainingPlan.id)).resolves.toEqual({ status: "saved" });
      await expect(remove(fixture.trainingPlan.id)).resolves.toEqual({ status: "not_found" });

      expect(
        (await repository.listTrainingPlans(workspaceId)).map((plan) => plan.databaseId),
      ).toEqual([other]);
      for (const id of [fixture.trainingPlan.id, fixture.otherTrainingPlan.id]) {
        await expect(repository.findTrainingPlanVersion(id, workspaceId)).resolves.toBeNull();
        await expect(
          repository.activateTrainingPlanVersion({ workspaceId, planVersionId: id }),
        ).resolves.toEqual({ status: "not_found" });
        await expect(
          repository.renameTrainingPlan({ workspaceId, planVersionId: id, name: "Outro" }),
        ).resolves.toEqual({ status: "not_found" });
      }
      await expect(
        new PrismaTrainingPlanCompositionRepository(client).findTrainingPlanComposition({
          workspaceId,
          planVersionId: fixture.trainingPlan.id,
        }),
      ).resolves.toBeNull();

      // Nothing recorded is removed: the plan is hidden, every row stays.
      const plan = await client.trainingPlan.findFirstOrThrow({
        where: { workspaceId, planId: "test_training" },
      });
      expect(plan.deletedAt).toBeInstanceOf(Date);
      expect(await client.trainingPlanVersion.count({ where: { planId: "test_training" } })).toBe(
        2,
      );
      expect(
        await client.trainingExecution.findUniqueOrThrow({ where: { id: fixture.execution.id } }),
      ).toMatchObject({ trainingPlanVersionId: fixture.trainingPlan.id });
      expect(
        await client.dailyTrainingAssignment.count({
          where: { trainingPlanVersionId: fixture.trainingPlan.id },
        }),
      ).toBe(1);
      expect(await client.trainingPlanActivation.count({ where: { workspaceId } })).toBe(2);
    }));

  it("orders a deletion and an activation of the same plan that race", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);
      const workspaceId = fixture.workspace.id;
      const contested = await savePlan(client, workspaceId, "Disputado");

      for (let round = 0; round < 3; round += 1) {
        const target = round === 0 ? contested : await savePlan(client, workspaceId, `R${round}`);
        const [activated, deleted] = await Promise.all([
          repository.activateTrainingPlanVersion({ workspaceId, planVersionId: target }),
          repository.deleteTrainingPlan({ workspaceId, planVersionId: target }),
        ]);
        const current = await client.trainingPlanActivation.findMany({
          where: { workspaceId, supersededAt: null },
        });
        const plan = await client.trainingPlanVersion.findUniqueOrThrow({ where: { id: target } });
        const row = await client.trainingPlan.findFirstOrThrow({
          where: { workspaceId, planId: plan.planId },
        });
        if (deleted.status === "saved") {
          // Deleted first: the activation then finds no plan.
          expect(activated).toEqual({ status: "not_found" });
          expect(current.map((entry) => entry.trainingPlanVersionId)).not.toContain(target);
          expect(row.deletedAt).not.toBeNull();
        } else {
          // Activated first: the active plan is not deleted.
          expect(activated).toEqual({ status: "saved" });
          expect(deleted).toEqual({ status: "active_plan" });
          expect(current.map((entry) => entry.trainingPlanVersionId)).toEqual([target]);
          expect(row.deletedAt).toBeNull();
        }
        expect(current.length).toBeLessThanOrEqual(1);
      }
    }));

  it("deletes a workout and links a warm-up only while the plan is not active", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const workspaceId = fixture.workspace.id;
      const composition = new PrismaTrainingPlanCompositionRepository(client);
      const dependencies = { repository: composition, resolveWorkspace: () => ({ workspaceId }) };
      const planVersionId = await savePlan(client, workspaceId, "Editável");

      const linked = await linkTrainingWarmup(dependencies, {
        planVersionId,
        sessionId: "warmup",
        workoutId: "main-b",
        idempotencyKey: randomUUID(),
      });
      if (linked.status !== "saved") throw new Error(linked.status);
      const afterLink = await composition.findTrainingPlanComposition({
        workspaceId,
        planVersionId,
      });
      expect(
        afterLink?.composition.workouts.find((entry) => entry.id === "main-b")?.preparationIds,
      ).toEqual(["warmup"]);

      const latest = (await composition.findTrainingPlanComposition({
        workspaceId,
        planVersionId,
      }))!;
      const removed = await deleteTrainingWorkout(dependencies, {
        planVersionId: latest.planVersionId,
        sessionId: "warmup",
        idempotencyKey: randomUUID(),
      });
      if (removed.status !== "saved") throw new Error(removed.status);
      const afterDelete = (await composition.findTrainingPlanComposition({
        workspaceId,
        planVersionId: latest.planVersionId,
      }))!;
      expect(afterDelete.composition.workouts.map((entry) => entry.id)).toEqual([
        "main-a",
        "main-b",
      ]);
      // The removed warm-up is no longer suggested.
      expect(
        afterDelete.composition.workouts.every((entry) => entry.preparationIds.length === 0),
      ).toBe(true);

      await new PrismaTrainingPlanCatalogRepository(client).activateTrainingPlanVersion({
        workspaceId,
        planVersionId: afterDelete.planVersionId,
      });
      await expect(
        deleteTrainingWorkout(dependencies, {
          planVersionId: afterDelete.planVersionId,
          sessionId: "main-a",
          idempotencyKey: randomUUID(),
        }),
      ).resolves.toEqual({ status: "active_plan" });
      // Another workspace does not see the plan.
      await expect(
        deleteTrainingWorkout(
          {
            repository: composition,
            resolveWorkspace: () => ({ workspaceId: fixture.anotherWorkspace.id }),
          },
          {
            planVersionId: afterDelete.planVersionId,
            sessionId: "main-a",
            idempotencyKey: randomUUID(),
          },
        ),
      ).resolves.toEqual({ status: "not_found" });
    }));

  it("deletes a workout of an imported plan without a name and keeps the imported version", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const workspaceId = fixture.workspace.id;
      const repository = new PrismaTrainingPlanCompositionRepository(client);
      const planVersionId = fixture.trainingPlan.id;
      await client.trainingPlanActivation.updateMany({
        where: { workspaceId, supersededAt: null },
        data: { supersededAt: new Date() },
      });
      await client.trainingPlanName.deleteMany({ where: { workspaceId } });
      await client.trainingPlan.updateMany({
        where: { workspaceId },
        data: { currentVersionId: planVersionId },
      });
      const before = (await repository.findTrainingPlanComposition({
        workspaceId,
        planVersionId,
      }))!;
      expect(before.composition.name).toBe("");
      const sessionId = before.composition.workouts[0]!.id;
      const sessions = await client.trainingSessionDefinition.count({
        where: { trainingPlanVersionId: before.planVersionId },
      });

      await expect(
        deleteTrainingWorkout(
          { repository, resolveWorkspace: () => ({ workspaceId }) },
          { planVersionId, sessionId, idempotencyKey: randomUUID() },
        ),
      ).resolves.toEqual({ status: "saved" });

      const after = (await repository.findTrainingPlanComposition({ workspaceId, planVersionId }))!;
      expect(after.planVersionId).not.toBe(before.planVersionId);
      expect(after.composition.workouts.map((entry) => entry.id)).not.toContain(sessionId);
      expect(after.composition.name).toBe("");
      expect(await client.trainingPlanName.count({ where: { workspaceId } })).toBe(0);
      expect(
        await client.trainingSessionDefinition.count({
          where: { trainingPlanVersionId: before.planVersionId },
        }),
      ).toBe(sessions);
    }));

  it("refuses the active nutrition plan and another workspace, and keeps the recorded days", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaNutritionPlanRepository(client);
      const workspaceId = fixture.workspace.id;
      const planVersionId = fixture.nutritionPlan.id;

      await repository.activateNutritionPlan({ workspaceId, planVersionId });
      await expect(repository.deleteNutritionPlan({ workspaceId, planVersionId })).resolves.toEqual(
        {
          status: "active_plan",
        },
      );
      await client.nutritionPlanActivation.updateMany({
        where: { workspaceId, supersededAt: null },
        data: { supersededAt: new Date() },
      });
      await expect(
        repository.deleteNutritionPlan({ workspaceId: fixture.anotherWorkspace.id, planVersionId }),
      ).resolves.toEqual({ status: "not_found" });
      await expect(repository.deleteNutritionPlan({ workspaceId, planVersionId })).resolves.toEqual(
        {
          status: "saved",
        },
      );

      expect(await repository.listNutritionPlans(workspaceId)).toEqual([]);
      await expect(
        repository.findNutritionPlanComposition({ workspaceId, planVersionId }),
      ).resolves.toBeNull();
      await expect(
        repository.activateNutritionPlan({ workspaceId, planVersionId }),
      ).resolves.toEqual({ status: "not_found" });
      expect(
        await client.dailyNutritionAssignment.count({
          where: { nutritionPlanVersionId: planVersionId },
        }),
      ).toBe(1);
      expect(await client.nutritionPlanVersion.count({ where: { id: planVersionId } })).toBe(1);
    }));
});
