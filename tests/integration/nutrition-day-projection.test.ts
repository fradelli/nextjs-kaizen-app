import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { chooseNutritionDayType } from "@/features/nutrition/application/choose-nutrition-day-type";
import { getNutritionDay } from "@/features/nutrition/application/get-nutrition-day";
import {
  activateNutritionPlan,
  saveNutritionPlan,
} from "@/features/nutrition/application/manage-nutrition-plans";
import { PrismaNutritionDayRepository } from "@/features/nutrition/data/prisma-nutrition-day-repository";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import type { NutritionPlanComposition } from "@/features/nutrition/domain/nutrition-plan-composition.types";
import { NutritionProjectionError } from "@/features/nutrition/domain/nutrition-projection.error";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

// Synthetic plan; quantities are text and stay exactly as written.
const week: NutritionPlanComposition = {
  name: "Semana comum",
  dayTypes: [
    {
      id: "training",
      label: "Dia com treino",
      minimumKcal: null,
      maximumKcal: null,
      note: null,
      mealIds: ["breakfast", "lunch"],
    },
    {
      id: "rest",
      label: "Dia de descanso",
      minimumKcal: null,
      maximumKcal: null,
      note: null,
      mealIds: ["lunch"],
    },
  ],
  meals: [
    {
      id: "breakfast",
      label: "Café da manhã",
      defaultTime: "07:30",
      required: true,
      note: null,
      options: [
        {
          id: "bread",
          label: "Pão",
          note: null,
          items: [
            { food: "pão integral", quantity: "1-2", unit: "fatia" },
            { food: "fruta", quantity: null, unit: null },
          ],
        },
        {
          id: "yogurt",
          label: "Iogurte",
          note: null,
          items: [{ food: "iogurte", quantity: "1", unit: "pote" }],
        },
      ],
    },
    {
      id: "lunch",
      label: "Almoço",
      defaultTime: null,
      required: true,
      note: null,
      options: [
        {
          id: "plate",
          label: "Prato",
          note: null,
          items: [{ food: "arroz", quantity: "4", unit: "colheres de sopa" }],
        },
      ],
    },
  ],
};

async function activePlan(client: Client, workspaceId: string, composition = week) {
  const deps = {
    repository: new PrismaNutritionPlanRepository(client),
    resolveWorkspace: () => ({ workspaceId }),
  };
  const saved = await saveNutritionPlan(deps, {
    planId: randomUUID(),
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition,
  });
  if (saved.status !== "saved") throw new Error(saved.status);
  await activateNutritionPlan(deps, { planVersionId: saved.planVersionId });
  return saved;
}

function day(client: Client, workspaceId: string, civilDate: string) {
  return getNutritionDay(
    {
      repository: new PrismaNutritionDayRepository(client),
      resolveWorkspace: () => ({ workspaceId }),
      now: () => new Date("2026-12-22T15:00:00Z"),
    },
    { civilDate },
  );
}

async function assign(
  client: Client,
  workspaceId: string,
  versionId: string,
  dayTypeId: string,
  civilDate = "2026-12-22",
) {
  const dayType = await client.nutritionDayTypeDefinition.findFirstOrThrow({
    where: { nutritionPlanVersionId: versionId, dayTypeId },
  });
  return client.dailyNutritionAssignment.create({
    data: {
      workspaceId,
      civilDate: new Date(`${civilDate}T00:00:00Z`),
      nutritionPlanVersionId: versionId,
      dayTypeId: dayType.id,
    },
  });
}

describe("nutrition day projection", { timeout: 60_000 }, () => {
  it("returns a defined empty result without a plan", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      expect(await day(client, workspace.id, "2026-12-22")).toEqual({
        status: "no_plan",
        civilDate: "2026-12-22",
        today: "2026-12-22",
      });
    }));

  it("asks for the day type and shows no meals until it is chosen", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      await activePlan(client, workspace.id);
      const result = await day(client, workspace.id, "2026-12-22");
      expect(result).toMatchObject({ status: "ready", dayType: null, assignment: null, meals: [] });
      if (result.status !== "ready") return;
      expect(result.plan.name).toBe("Semana comum");
      expect(result.dayTypes.map((dayType) => dayType.label)).toEqual([
        "Dia com treino",
        "Dia de descanso",
      ]);
    }));

  it("projects meals in plan order with options and text exactly as stored, per workspace", () =>
    withImportDatabase(async (client) => {
      const owner = await client.workspace.create({ data: {} });
      const other = await client.workspace.create({ data: {} });
      const saved = await activePlan(client, owner.id);
      const otherPlan = await activePlan(client, other.id, { ...week, name: "Outro" });
      await assign(client, owner.id, saved.planVersionId, "training");
      await assign(client, other.id, otherPlan.planVersionId, "rest");

      const result = await day(client, owner.id, "2026-12-22");
      if (result.status !== "ready") throw new Error(result.status);
      expect(result.dayType?.dayTypeId).toBe("training");
      expect(result.meals.map((meal) => [meal.mealId, meal.defaultTime])).toEqual([
        ["breakfast", "07:30"],
        ["lunch", null],
      ]);
      expect(result.meals[0]!.options.map((option) => option.items)).toEqual([
        [
          { food: "pão integral", quantity: "1-2", unit: "fatia" },
          { food: "fruta", quantity: null, unit: null },
        ],
        [{ food: "iogurte", quantity: "1", unit: "pote" }],
      ]);
      // Nothing of the other workspace leaks in.
      const ids = JSON.stringify(result);
      expect(ids).not.toContain(otherPlan.planVersionId);
      const otherDay = await day(client, other.id, "2026-12-22");
      if (otherDay.status !== "ready") throw new Error(otherDay.status);
      expect(otherDay.plan.name).toBe("Outro");
      expect(otherDay.meals.map((meal) => meal.mealId)).toEqual(["lunch"]);
    }));

  it("combines the records of the day and keeps the version they were recorded with", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const first = await activePlan(client, workspace.id);
      const assignment = await assign(client, workspace.id, first.planVersionId, "training");
      const meal = await client.mealDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: first.planVersionId, mealId: "lunch" },
      });
      await client.mealExecution.create({
        data: {
          workspaceId: workspace.id,
          assignmentId: assignment.id,
          nutritionPlanVersionId: first.planVersionId,
          mealDefinitionId: meal.id,
          status: "skipped",
          comment: "sem fome",
        },
      });
      // Another plan becomes active; the recorded day keeps its version.
      await activePlan(client, workspace.id, { ...week, name: "Novo" });
      const recorded = await day(client, workspace.id, "2026-12-22");
      if (recorded.status !== "ready") throw new Error(recorded.status);
      expect(recorded.plan.planVersionId).toBe(first.planVersionId);
      expect(recorded.assignment).toMatchObject({ frozen: true });
      expect(recorded.meals[1]!.execution).toMatchObject({
        status: "skipped",
        comment: "sem fome",
      });
      // A day without records follows the active plan.
      const next = await day(client, workspace.id, "2026-12-23");
      if (next.status !== "ready") throw new Error(next.status);
      expect(next.plan.name).toBe("Novo");
    }));

  it("keeps the chosen day type when the active plan changes and has the same day type", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const first = await activePlan(client, workspace.id);
      await assign(client, workspace.id, first.planVersionId, "rest");
      const second = await activePlan(client, workspace.id, { ...week, name: "Novo" });
      const result = await day(client, workspace.id, "2026-12-22");
      if (result.status !== "ready") throw new Error(result.status);
      expect(result.plan.planVersionId).toBe(second.planVersionId);
      expect(result.dayType?.dayTypeId).toBe("rest");
    }));

  it("returns a defined error for an invalid reference", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const saved = await activePlan(client, workspace.id);
      await client.$executeRaw`ALTER TABLE meal_option_definition DISABLE TRIGGER USER`;
      await client.mealOptionDefinition.updateMany({
        where: { nutritionPlanVersionId: saved.planVersionId, optionId: "plate" },
        data: { items: [{ quantity: "1" }] },
      });
      await client.$executeRaw`ALTER TABLE meal_option_definition ENABLE TRIGGER USER`;
      await assign(client, workspace.id, saved.planVersionId, "rest");
      await expect(day(client, workspace.id, "2026-12-22")).rejects.toBeInstanceOf(
        NutritionProjectionError,
      );
    }));
  it("records the chosen day type with a revision, per workspace, and freezes it once a meal is recorded", () =>
    withImportDatabase(async (client) => {
      const owner = await client.workspace.create({ data: {} });
      const other = await client.workspace.create({ data: {} });
      const saved = await activePlan(client, owner.id);
      await activePlan(client, other.id);
      const deps = (workspaceId: string) => ({
        repository: new PrismaNutritionDayRepository(client),
        resolveWorkspace: () => ({ workspaceId }),
      });
      const rest = await client.nutritionDayTypeDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: saved.planVersionId, dayTypeId: "rest" },
      });
      const training = await client.nutritionDayTypeDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: saved.planVersionId, dayTypeId: "training" },
      });
      const choose = (workspaceId: string, id: string, expectedRevision: number | null) =>
        chooseNutritionDayType(deps(workspaceId), {
          civilDate: "2026-12-22",
          dayTypeDefinitionId: id,
          expectedRevision,
        });
      // Another workspace cannot use this plan's day type.
      expect(await choose(other.id, rest.id, null)).toEqual({ status: "not_found" });
      expect(await choose(owner.id, rest.id, null)).toEqual({ status: "saved", revision: 0 });
      expect(await choose(owner.id, training.id, null)).toEqual({ status: "conflict" });
      expect(await choose(owner.id, training.id, 0)).toEqual({ status: "saved", revision: 1 });
      const result = await day(client, owner.id, "2026-12-22");
      if (result.status !== "ready") throw new Error(result.status);
      expect(result.dayType?.dayTypeId).toBe("training");
      const assignment = await client.dailyNutritionAssignment.findFirstOrThrow({
        where: { workspaceId: owner.id },
      });
      await client.mealExecution.create({
        data: {
          workspaceId: owner.id,
          assignmentId: assignment.id,
          nutritionPlanVersionId: saved.planVersionId,
          mealDefinitionId: result.meals[0]!.mealDefinitionId,
          status: "skipped",
        },
      });
      expect(await choose(owner.id, rest.id, 1)).toEqual({ status: "frozen" });
      expect(
        await client.dailyNutritionAssignment.count({ where: { workspaceId: other.id } }),
      ).toBe(0);
    }));
});
