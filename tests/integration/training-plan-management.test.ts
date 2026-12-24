import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getActiveTrainingPlan } from "@/features/training/application/get-active-training-plan";
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

function currentTrainingActivations(
  client: Parameters<Parameters<typeof withImportDatabase>[0]>[0],
) {
  return client.trainingPlanActivation.findMany({ where: { supersededAt: null } });
}

describe("training plan names and activation with PostgreSQL", () => {
  it("names every version of a plan in the workspace only", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);

      await expect(
        repository.renameTrainingPlan({
          workspaceId: fixture.workspace.id,
          planVersionId: fixture.otherTrainingPlan.id,
          name: "Treino de força",
        }),
      ).resolves.toEqual({ status: "saved" });
      await expect(
        repository.renameTrainingPlan({
          workspaceId: fixture.workspace.id,
          planVersionId: fixture.trainingPlan.id,
          name: "Treino de força",
        }),
      ).resolves.toEqual({ status: "unchanged" });

      const names = (workspaceId: string) =>
        repository
          .listTrainingPlans(workspaceId)
          .then((plans) => plans.map((plan) => [plan.version, plan.name]));
      expect(await names(fixture.workspace.id)).toEqual([
        ["1", "Treino de força"],
        ["2", "Treino de força"],
      ]);
      // The plans belong to the first workspace only.
      expect(await names(fixture.anotherWorkspace.id)).toEqual([]);
      await expect(
        repository.renameTrainingPlan({
          workspaceId: fixture.anotherWorkspace.id,
          planVersionId: fixture.trainingPlan.id,
          name: "Outro",
        }),
      ).resolves.toEqual({ status: "not_found" });
      await expect(
        repository.renameTrainingPlan({
          workspaceId: fixture.workspace.id,
          planVersionId: randomUUID(),
          name: "Outro",
        }),
      ).resolves.toEqual({ status: "not_found" });
    }));

  it("rejects a blank or untrimmed name in the database", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      for (const name of ["   ", " Força", "a".repeat(81)]) {
        await expect(
          client.trainingPlanName.create({
            data: { workspaceId: fixture.workspace.id, planId: "test_training", name },
          }),
        ).rejects.toThrow();
      }
    }));

  it("keeps exactly one current training activation and repeats without changes", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);
      const activate = (planVersionId: string) =>
        repository.activateTrainingPlanVersion({
          workspaceId: fixture.workspace.id,
          planVersionId,
        });

      await expect(activate(fixture.trainingPlan.id)).resolves.toEqual({ status: "saved" });
      await expect(activate(fixture.trainingPlan.id)).resolves.toEqual({ status: "unchanged" });
      await expect(activate(fixture.otherTrainingPlan.id)).resolves.toEqual({ status: "saved" });
      await expect(activate(randomUUID())).resolves.toEqual({ status: "not_found" });

      const current = await currentTrainingActivations(client);
      expect(current).toHaveLength(1);
      expect(current[0]).toMatchObject({
        workspaceId: fixture.workspace.id,
        trainingPlanVersionId: fixture.otherTrainingPlan.id,
      });
      expect(await client.trainingPlanActivation.count()).toBe(2);
      // The previous build's table is no longer written.
      expect(await client.planActivation.count({ where: { domain: "training" } })).toBe(0);
      const plans = await listTrainingPlans({
        repository,
        resolveWorkspace: () => ({ workspaceId: fixture.workspace.id }),
      });
      expect(plans).toMatchObject([{ id: fixture.otherTrainingPlan.id, active: true }]);
    }));

  it("reads the workouts of the plan that becomes active, and only where the plan exists", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);
      const activate = (planVersionId: string) =>
        repository.activateTrainingPlanVersion({
          workspaceId: fixture.workspace.id,
          planVersionId,
        });
      const activeWorkouts = async (workspaceId: string) => {
        const plan = await getActiveTrainingPlan({
          repository,
          resolveWorkspace: () => ({ workspaceId }),
        });
        return plan?.sessions.map((session) => session.sessionId) ?? null;
      };
      const workout = (id: string, role: "main" | "preparation") => ({
        id,
        role,
        name: id,
        targetDurationMinutes: 30,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        preparationIds: [],
        exercises: [],
      });
      const planId = randomUUID();
      const saved = await new PrismaTrainingPlanCompositionRepository(client).saveTrainingPlan({
        workspaceId: fixture.workspace.id,
        planId,
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        // The plan order differs from the ID order.
        composition: {
          name: "Viagem",
          workouts: [
            workout("z-first", "main"),
            workout("a-second", "main"),
            workout("m-warmup", "preparation"),
          ],
        },
      });
      if (saved.status !== "saved") throw new Error(saved.status);

      expect(await activeWorkouts(fixture.workspace.id)).toBeNull();
      await activate(fixture.trainingPlan.id);
      expect(await activeWorkouts(fixture.workspace.id)).toEqual(["test_main", "test_preparation"]);
      // Each workspace has its own active plan, so the other one still has none.
      expect(await activeWorkouts(fixture.anotherWorkspace.id)).toBeNull();

      await activate(saved.planVersionId);
      expect(await activeWorkouts(fixture.workspace.id)).toEqual([
        "z-first",
        "a-second",
        "m-warmup",
      ]);
      expect(await activeWorkouts(fixture.anotherWorkspace.id)).toBeNull();
    }));

  it("leaves one current activation when two activations race", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const repository = new PrismaTrainingPlanCatalogRepository(client);

      const results = await Promise.all(
        [fixture.trainingPlan.id, fixture.otherTrainingPlan.id].map((planVersionId) =>
          repository.activateTrainingPlanVersion({
            workspaceId: fixture.workspace.id,
            planVersionId,
          }),
        ),
      );

      expect(results.every((result) => result.status !== "not_found")).toBe(true);
      expect(await currentTrainingActivations(client)).toHaveLength(1);
    }));

  it("still requires the nutrition pointer for a nutrition activation", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));

      await expect(
        client.planActivation.create({
          data: {
            domain: "nutrition",
            logicalEnvironment: "local",
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            activatedAt: new Date(),
          },
        }),
      ).rejects.toThrow(/ACTIVATION_POINTER_KIND_INVALID/);
    }));
});
