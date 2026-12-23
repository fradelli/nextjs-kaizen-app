import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { chooseNutritionDayType } from "@/features/nutrition/application/choose-nutrition-day-type";
import { getNutritionDay } from "@/features/nutrition/application/get-nutrition-day";
import {
  activateNutritionPlan,
  getNutritionPlanComposition,
  saveNutritionPlan,
} from "@/features/nutrition/application/manage-nutrition-plans";
import { recordNutritionMeal } from "@/features/nutrition/application/record-nutrition-meal";
import { PrismaNutritionDayRepository } from "@/features/nutrition/data/prisma-nutrition-day-repository";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import type { NutritionPlanComposition } from "@/features/nutrition/domain/nutrition-plan-composition.types";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

// Synthetic plan; quantities are text and stay as written.
const week: NutritionPlanComposition = {
  name: "Semana comum",
  dayTypes: [
    {
      id: "training",
      label: "Dia com treino",
      minimumKcal: null,
      maximumKcal: null,
      note: null,
      mealIds: ["breakfast"],
    },
  ],
  meals: [
    {
      id: "breakfast",
      label: "Café da manhã",
      defaultTime: null,
      required: true,
      note: null,
      options: [
        {
          id: "bread",
          label: "Pão",
          note: null,
          items: [
            { food: "pão", quantity: "1-2", unit: "fatia" },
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
  ],
};

async function setUp(client: Client, workspaceId: string) {
  const plans = {
    repository: new PrismaNutritionPlanRepository(client),
    resolveWorkspace: () => ({ workspaceId }),
  };
  const saved = await saveNutritionPlan(plans, {
    planId: randomUUID(),
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition: week,
  });
  if (saved.status !== "saved") throw new Error(saved.status);
  await activateNutritionPlan(plans, { planVersionId: saved.planVersionId });
  const days = {
    repository: new PrismaNutritionDayRepository(client),
    resolveWorkspace: () => ({ workspaceId }),
  };
  const dayType = await client.nutritionDayTypeDefinition.findFirstOrThrow({
    where: { nutritionPlanVersionId: saved.planVersionId },
  });
  await chooseNutritionDayType(days, {
    civilDate: "2026-12-22",
    dayTypeDefinitionId: dayType.id,
    expectedRevision: null,
  });
  const read = async () => {
    const day = await getNutritionDay(
      { ...days, now: () => new Date("2026-12-22T15:00:00Z") },
      { civilDate: "2026-12-22" },
    );
    if (day.status !== "ready") throw new Error(day.status);
    return day;
  };
  const meal = (await read()).meals[0]!;
  const base = {
    civilDate: "2026-12-22",
    planVersionId: saved.planVersionId,
    mealDefinitionId: meal.mealDefinitionId,
  };
  return {
    plans,
    days,
    saved,
    read,
    meal,
    base,
    record: (command: Parameters<typeof recordNutritionMeal>[1]) =>
      recordNutritionMeal(days, command),
  };
}

const item = (
  food: string,
  quantity: string | null,
  unit: string | null,
  eaten = true,
  extra = false,
) => ({ food, quantity, unit, eaten, extra });

describe("meal recording", { timeout: 90_000 }, () => {
  it("records the option on screen with what was eaten, restores it after a reload, and keeps the plan", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const other = await client.workspace.create({ data: {} });
      const { meal, base, record, read, plans, saved } = await setUp(client, workspace.id);
      const before = await getNutritionPlanComposition(plans, {
        planVersionId: saved.planVersionId,
      });
      const yogurt = meal.options[1]!.optionDefinitionId;
      const result = await record({
        ...base,
        operationId: randomUUID(),
        expectedRevision: null,
        action: "conclude",
        optionDefinitionId: yogurt,
        comment: "  com pressa ",
        items: [item("iogurte", "2", "pote"), item("suco", "0,3", "L", true, true)],
      });
      expect(result).toEqual({ status: "saved", revision: 0, mealStatus: "followed_different" });
      const reloaded = (await read()).meals[0]!.execution!;
      expect(reloaded).toMatchObject({
        status: "followed_different",
        optionDefinitionId: null,
        chosenOptionDefinitionId: yogurt,
        alternativeDescription: "iogurte 2 pote; suco 0,3 L",
        comment: "com pressa",
        items: [item("iogurte", "2", "pote"), item("suco", "0,3", "L", true, true)],
      });
      expect(
        await getNutritionPlanComposition(plans, { planVersionId: saved.planVersionId }),
      ).toEqual(before);
      // Invisible from another workspace, which cannot record into it either.
      expect(await client.mealExecution.count({ where: { workspaceId: other.id } })).toBe(0);
      const intruder = await recordNutritionMeal(
        {
          repository: new PrismaNutritionDayRepository(client),
          resolveWorkspace: () => ({ workspaceId: other.id }),
        },
        { ...base, operationId: randomUUID(), expectedRevision: null, action: "reopen" },
      );
      expect(intruder).toEqual({ status: "not_found" });
    }));

  it("maps as planned and skipped, reopens and corrects with revisions, and refuses forged plan foods", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const { meal, base, record, read } = await setUp(client, workspace.id);
      const bread = meal.options[0]!.optionDefinitionId;
      const conclude = (expectedRevision: number | null, items: ReturnType<typeof item>[]) =>
        record({
          ...base,
          operationId: randomUUID(),
          expectedRevision,
          action: "conclude",
          optionDefinitionId: bread,
          comment: null,
          items,
        });
      expect(
        await conclude(null, [item("pão", "1-2", "fatia"), item("fruta", null, null)]),
      ).toMatchObject({ mealStatus: "followed_plan", revision: 0 });
      expect((await read()).meals[0]!.execution).toMatchObject({
        optionDefinitionId: bread,
        alternativeDescription: null,
      });
      expect(
        await conclude(null, [item("pão", "1-2", "fatia"), item("fruta", null, null)]),
      ).toEqual({ status: "conflict" });
      // A concluded meal is not concluded again, even with its current revision.
      expect(await conclude(0, [item("pão", "1-2", "fatia"), item("fruta", null, null)])).toEqual({
        status: "conflict",
      });
      expect(
        await record({ ...base, operationId: randomUUID(), expectedRevision: 0, action: "reopen" }),
      ).toMatchObject({ mealStatus: "pending", revision: 1 });
      expect((await read()).meals[0]!.execution).toMatchObject({
        status: "pending",
        chosenOptionDefinitionId: bread,
      });
      expect(
        await conclude(1, [item("pão", "1-2", "fatia", false), item("fruta", null, null, false)]),
      ).toMatchObject({ mealStatus: "skipped", revision: 2 });
      expect(
        await record({ ...base, operationId: randomUUID(), expectedRevision: 2, action: "reopen" }),
      ).toMatchObject({ mealStatus: "pending", revision: 3 });
      expect(await conclude(3, [item("bolo", "1-2", "fatia"), item("fruta", null, null)])).toEqual({
        status: "invalid",
      });
      expect(await conclude(3, [item("pão", "1-2", "fatia")])).toEqual({ status: "invalid" });
      // A day with a record keeps its day type.
      expect((await read()).assignment?.frozen).toBe(true);
    }));

  it("returns the first result for a repeated operation and refuses a reused key", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const { meal, base, record } = await setUp(client, workspace.id);
      const operationId = randomUUID();
      const command = {
        ...base,
        operationId,
        expectedRevision: null,
        action: "conclude" as const,
        optionDefinitionId: meal.options[0]!.optionDefinitionId,
        comment: null,
        items: [item("pão", "2", "fatia"), item("fruta", null, null)],
      };
      const first = await record(command);
      expect(await record(command)).toEqual(first);
      expect(await record({ ...command, comment: "outro" })).toEqual({ status: "key_reused" });
      expect(await client.mealExecution.count({ where: { workspaceId: workspace.id } })).toBe(1);
      // Two concurrent conclusions of the same meal: one is saved, the other is a conflict.
      const reopen = (id: string) =>
        record({ ...base, operationId: id, expectedRevision: 0, action: "reopen" });
      const results = await Promise.all([reopen(randomUUID()), reopen(randomUUID())]);
      expect(results.map((result) => result.status).sort()).toEqual(["conflict", "saved"]);
    }));

  it("refuses a meal of a plan version the page no longer shows", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const { meal, base, record, plans } = await setUp(client, workspace.id);
      const next = await saveNutritionPlan(plans, {
        planId: randomUUID(),
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: { ...week, name: "Novo" },
      });
      if (next.status !== "saved") throw new Error(next.status);
      await activateNutritionPlan(plans, { planVersionId: next.planVersionId });
      expect(
        await record({
          ...base,
          operationId: randomUUID(),
          expectedRevision: null,
          action: "conclude",
          optionDefinitionId: meal.options[0]!.optionDefinitionId,
          comment: null,
          items: [item("pão", "1-2", "fatia"), item("fruta", null, null)],
        }),
      ).toEqual({ status: "conflict" });
    }));
});
