import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { listNutritionPlans } from "@/features/nutrition/application/manage-nutrition-plans";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

const meal = {
  id: "lunch",
  label: "Almoço",
  defaultTime: null,
  required: true,
  note: null,
  options: [
    {
      id: randomUUID(),
      label: "Arroz e feijão",
      note: null,
      items: [{ food: "Arroz", quantity: "100", unit: "g" }],
    },
  ],
};

/** The same steps for both kinds of program, because both lists behave the same. */
function training(client: Client, workspaceId: string) {
  const repository = new PrismaTrainingPlanCatalogRepository(client);
  return {
    create: async (name: string) => {
      const saved = await new PrismaTrainingPlanCompositionRepository(client).saveTrainingPlan({
        workspaceId,
        planId: randomUUID(),
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: { name, workouts: [] },
      });
      if (saved.status !== "saved") throw new Error(saved.status);
      return { planId: saved.planId, versionId: saved.planVersionId };
    },
    order: (
      planIds: readonly string[],
      activate: string | null = null,
      inWorkspace = workspaceId,
    ) => repository.orderTrainingPlans({ workspaceId: inWorkspace, planIds, activate }),
    list: async () =>
      (await listTrainingPlans({ repository, resolveWorkspace: () => ({ workspaceId }) })).map(
        (plan) => `${plan.name}${plan.active ? "*" : ""}`,
      ),
  };
}

function nutrition(client: Client, workspaceId: string) {
  const repository = new PrismaNutritionPlanRepository(client);
  return {
    create: async (name: string) => {
      const saved = await repository.saveNutritionPlan({
        workspaceId,
        planId: randomUUID(),
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: {
          name,
          dayTypes: [
            {
              id: randomUUID(),
              label: "Comum",
              minimumKcal: null,
              maximumKcal: null,
              note: null,
              mealIds: [meal.id],
            },
          ],
          meals: [meal],
        },
      });
      if (saved.status !== "saved") throw new Error(saved.status);
      return { planId: saved.planId, versionId: saved.planVersionId };
    },
    order: (
      planIds: readonly string[],
      activate: string | null = null,
      inWorkspace = workspaceId,
    ) => repository.orderNutritionPlans({ workspaceId: inWorkspace, planIds, activate }),
    list: async () =>
      (await listNutritionPlans({ repository, resolveWorkspace: () => ({ workspaceId }) })).map(
        (plan) => `${plan.name}${plan.active ? "*" : ""}`,
      ),
  };
}

describe.each([
  ["training", training],
  ["nutrition", nutrition],
] as const)("order of the %s programs with PostgreSQL", (_, open) => {
  it("keeps the order of the person, and makes the top one the main program in the same save", () =>
    withImportDatabase(async (client) => {
      const { id: workspaceId } = await client.workspace.create({ data: {} });
      const plans = open(client, workspaceId);
      const a = await plans.create("A");
      const b = await plans.create("B");
      const c = await plans.create("C");
      // Without an order, the newest comes first, as before the table existed.
      expect(await plans.list()).toEqual(["C", "B", "A"]);

      await expect(plans.order([a.planId, c.planId, b.planId], a.versionId)).resolves.toEqual({
        status: "saved",
      });
      expect(await plans.list()).toEqual(["A*", "C", "B"]);
      await plans.order([a.planId, b.planId, c.planId]);
      expect(await plans.list()).toEqual(["A*", "B", "C"]);
      // A new program enters right below the main one.
      await plans.create("D");
      expect(await plans.list()).toEqual(["A*", "D", "B", "C"]);

      // A refused main program saves no order.
      await expect(plans.order([c.planId, a.planId], randomUUID())).resolves.toEqual({
        status: "not_found",
      });
      expect(await plans.list()).toEqual(["A*", "D", "B", "C"]);
    }));

  it("keeps one whole order when two saves arrive together", () =>
    withImportDatabase(async (client) => {
      const { id: workspaceId } = await client.workspace.create({ data: {} });
      const plans = open(client, workspaceId);
      const a = await plans.create("A");
      const b = await plans.create("B");
      const c = await plans.create("C");
      for (let round = 0; round < 5; round++) {
        const saved = await Promise.all([
          plans.order([a.planId, b.planId, c.planId], a.versionId),
          plans.order([c.planId, b.planId, a.planId], c.versionId),
        ]);
        expect(saved).toEqual([{ status: "saved" }, { status: "saved" }]);
        expect(["A*,B,C", "C*,B,A"]).toContain((await plans.list()).join());
      }
    }));

  it("ignores the programs of another workspace", () =>
    withImportDatabase(async (client) => {
      const { id: workspaceId } = await client.workspace.create({ data: {} });
      const { id: other } = await client.workspace.create({ data: {} });
      const plans = open(client, workspaceId);
      const a = await plans.create("A");
      await plans.create("B");
      await expect(plans.order([a.planId], null, other)).resolves.toEqual({ status: "saved" });
      await expect(plans.order([a.planId], a.versionId, other)).resolves.toEqual({
        status: "not_found",
      });
      const ordered = { where: { position: { not: null } } };
      expect(await client.trainingPlan.count(ordered)).toBe(0);
      expect(await client.nutritionPlan.count(ordered)).toBe(0);
      expect(await plans.list()).toEqual(["B", "A"]);
    }));
});
