import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  activateNutritionPlan,
  getNutritionPlanComposition,
  saveNutritionPlan,
} from "@/features/nutrition/application/manage-nutrition-plans";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import type { NutritionPlanComposition } from "@/features/nutrition/domain/nutrition-plan-composition.types";
import { activateSelectedPlanDefinitions } from "@/features/plan-definition-import/data/activate-selected-plan-definitions";
import { readPlanDefinitionsFromGit } from "@/features/plan-definition-import/data/read-plan-definitions-from-git";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

// Synthetic plan without an energy range or times: the app must not invent them.
function commonWeek(option = "Pão e fruta"): NutritionPlanComposition {
  return {
    name: "Semana comum",
    dayTypes: [
      {
        id: "training_day",
        label: "Dia com treino",
        minimumKcal: null,
        maximumKcal: null,
        note: null,
        mealIds: ["breakfast", "lunch"],
      },
      {
        id: "rest_day",
        label: "Dia de descanso",
        minimumKcal: 1800,
        maximumKcal: 2200,
        note: "Sem lanche extra",
        mealIds: ["lunch"],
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
            label: option,
            note: null,
            items: [
              { food: "pão integral", quantity: "2", unit: "fatia" },
              { food: "fruta", quantity: null, unit: null },
            ],
          },
        ],
      },
      {
        id: "lunch",
        label: "Almoço",
        defaultTime: "12:30",
        required: false,
        note: "Quando houver tempo",
        options: [],
      },
    ],
  };
}

function dependencies(client: Client, workspaceId: string) {
  return {
    repository: new PrismaNutritionPlanRepository(client),
    resolveWorkspace: () => ({ workspaceId }),
  };
}

async function create(client: Client, workspaceId: string, composition = commonWeek()) {
  const planId = randomUUID();
  const result = await saveNutritionPlan(dependencies(client, workspaceId), {
    planId,
    expectedRevision: null,
    idempotencyKey: randomUUID(),
    composition,
  });
  if (result.status !== "saved") throw new Error(`Not saved: ${result.status}`);
  return result;
}

describe("nutrition plans written in the app", () => {
  it("creates, reopens, edits, and activates a plan without inventing values", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const deps = dependencies(client, workspace.id);
      const created = await create(client, workspace.id);
      expect(created.revision).toBe(1);

      const reopened = await getNutritionPlanComposition(deps, {
        planVersionId: created.planVersionId,
      });
      expect(reopened).toEqual({
        planId: created.planId,
        planVersionId: created.planVersionId,
        revision: 1,
        active: false,
        imported: false,
        composition: commonWeek(),
      });
      const version = await client.nutritionPlanVersion.findUniqueOrThrow({
        where: { id: created.planVersionId },
        include: { nutritionDayTypeDefinition_plan: true, mealDefinition_plan: true },
      });
      expect(version).toMatchObject({
        workspaceId: workspace.id,
        importBatchId: null,
        professionalStatus: null,
        lifecycleStatus: "authored",
      });
      const trainingDay = version.nutritionDayTypeDefinition_plan.find(
        (dayType) => dayType.dayTypeId === "training_day",
      )!;
      expect(trainingDay).toMatchObject({
        minimumKcal: null,
        maximumKcal: null,
        energyBandId: null,
        energyBandStatus: null,
        minimumModules: null,
        mealRule: null,
      });

      const edited = await saveNutritionPlan(deps, {
        planId: created.planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: commonWeek("Café reforçado"),
      });
      expect(edited).toMatchObject({ status: "saved", revision: 2 });
      if (edited.status !== "saved") return;
      // An earlier address opens the current content.
      const current = await getNutritionPlanComposition(deps, {
        planVersionId: created.planVersionId,
      });
      expect(current?.planVersionId).toBe(edited.planVersionId);
      expect(current?.composition.meals[0]!.options[0]!.label).toBe("Café reforçado");

      expect(await activateNutritionPlan(deps, { planVersionId: edited.planVersionId })).toEqual({
        status: "saved",
      });
      expect(await activateNutritionPlan(deps, { planVersionId: edited.planVersionId })).toEqual({
        status: "unchanged",
      });
      // Saving the active plan keeps it active with its new version.
      const third = await saveNutritionPlan(deps, {
        planId: created.planId,
        expectedRevision: 2,
        idempotencyKey: randomUUID(),
        composition: commonWeek("Café leve"),
      });
      if (third.status !== "saved") throw new Error(third.status);
      const activations = await client.nutritionPlanActivation.findMany({
        where: { workspaceId: workspace.id },
        orderBy: { activatedAt: "asc" },
      });
      expect(
        activations.map((row) => [row.nutritionPlanVersionId, row.supersededAt === null]),
      ).toEqual([
        [edited.planVersionId, false],
        [third.planVersionId, true],
      ]);
    }));

  it("repeats a save by its key, refuses a reused key, and reports a newer version", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const deps = dependencies(client, workspace.id);
      const created = await create(client, workspace.id);
      const input = {
        planId: created.planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: commonWeek("Café reforçado"),
      };
      const first = await saveNutritionPlan(deps, input);
      expect(await saveNutritionPlan(deps, input)).toEqual(first);
      expect(
        await saveNutritionPlan(deps, { ...input, composition: commonWeek("Outro café") }),
      ).toEqual({ status: "key_reused" });
      expect(await saveNutritionPlan(deps, { ...input, idempotencyKey: randomUUID() })).toEqual({
        status: "conflict",
        currentRevision: 2,
      });
      expect(
        await saveNutritionPlan(deps, {
          ...input,
          expectedRevision: null,
          idempotencyKey: randomUUID(),
        }),
      ).toEqual({ status: "conflict", currentRevision: 2 });
      expect(
        await client.nutritionPlanVersion.count({ where: { workspaceId: workspace.id } }),
      ).toBe(2);
    }));

  it("lets only one of two concurrent edits of the same revision save", () =>
    withImportDatabase(async (client, { createConnection }) => {
      const workspace = await client.workspace.create({ data: {} });
      const created = await create(client, workspace.id);
      const results = await Promise.all(
        ["Café A", "Café B"].map((label) =>
          saveNutritionPlan(dependencies(createConnection(), workspace.id), {
            planId: created.planId,
            expectedRevision: 1,
            idempotencyKey: randomUUID(),
            composition: commonWeek(label),
          }),
        ),
      );
      expect(results.map((result) => result.status).sort()).toEqual(["conflict", "saved"]);
      expect(await client.nutritionPlan.findFirstOrThrow()).toMatchObject({ revision: 2 });
    }));

  it("keeps each plan inside its workspace", () =>
    withImportDatabase(async (client) => {
      const owner = await client.workspace.create({ data: {} });
      const other = await client.workspace.create({ data: {} });
      const created = await create(client, owner.id);
      const outsider = dependencies(client, other.id);
      expect(
        await getNutritionPlanComposition(outsider, { planVersionId: created.planVersionId }),
      ).toBeNull();
      expect(
        await activateNutritionPlan(outsider, { planVersionId: created.planVersionId }),
      ).toEqual({ status: "not_found" });
      expect(
        await saveNutritionPlan(outsider, {
          planId: created.planId,
          expectedRevision: 1,
          idempotencyKey: randomUUID(),
          composition: commonWeek("Invasão"),
        }),
      ).toEqual({ status: "not_found" });
      // The same plan ID may exist in each workspace without touching the other.
      const sameId = await saveNutritionPlan(outsider, {
        planId: created.planId,
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: commonWeek("Outro"),
      });
      expect(sameId).toMatchObject({ status: "saved", revision: 1 });
      expect(await client.nutritionPlanActivation.count()).toBe(0);
      expect(
        (
          await getNutritionPlanComposition(dependencies(client, owner.id), {
            planVersionId: created.planVersionId,
          })
        )?.composition.meals[0]!.options[0]!.label,
      ).toBe("Pão e fruta");
    }));

  it("keeps what was planned for a meal recorded before an edit", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const deps = dependencies(client, workspace.id);
      const created = await create(client, workspace.id);
      const before = await client.mealDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: created.planVersionId, mealId: "breakfast" },
        include: { mealOptionDefinition_meal: true },
      });
      const dayType = await client.nutritionDayTypeDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: created.planVersionId, dayTypeId: "training_day" },
      });
      const assignment = await client.dailyNutritionAssignment.create({
        data: {
          workspaceId: workspace.id,
          civilDate: new Date("2026-12-21T00:00:00Z"),
          nutritionPlanVersionId: created.planVersionId,
          dayTypeId: dayType.id,
        },
      });
      const execution = await client.mealExecution.create({
        data: {
          workspaceId: workspace.id,
          assignmentId: assignment.id,
          nutritionPlanVersionId: created.planVersionId,
          mealDefinitionId: before.id,
          status: "followed_plan",
          optionDefinitionId: before.mealOptionDefinition_meal[0]!.id,
        },
      });

      const edited = await saveNutritionPlan(deps, {
        planId: created.planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: {
          ...commonWeek("Café reforçado"),
          meals: commonWeek().meals.slice(1),
          dayTypes: [],
        },
      });
      expect(edited).toMatchObject({ status: "saved", revision: 2 });
      const recorded = await client.mealExecution.findUniqueOrThrow({
        where: { id: execution.id },
        include: { meal: { include: { mealOptionDefinition_meal: true } } },
      });
      expect(recorded.nutritionPlanVersionId).toBe(created.planVersionId);
      expect(recorded.meal).toEqual(before);
      expect(recorded.meal.label).toBe("Café da manhã");
    }));

  it("activates an imported plan only when the workspace has no active plan", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const created = await create(client, workspace.id);
      await activateNutritionPlan(dependencies(client, workspace.id), {
        planVersionId: created.planVersionId,
      });
      const snapshot = await readPlanDefinitionsFromGit(process.cwd());
      const pointer = snapshot.sources.find((source) => source.kind === "nutrition_pointer")!;
      const imported = await client.nutritionPlanVersion.create({
        data: {
          workspaceId: workspace.id,
          planId: "imported_plan",
          version: "1.0.0",
          lifecycleStatus: "active",
          sourceCreatedOn: new Date("2026-09-02"),
          sourceUpdatedOn: new Date("2026-09-02"),
          effectiveFrom: new Date("2026-09-02"),
          timezone: "America/Sao_Paulo",
        },
      });
      await client.nutritionPlan.create({
        data: { workspaceId: workspace.id, planId: "imported_plan", currentVersionId: imported.id },
      });
      const versions = new Map([[pointer.document.active_plan_path as string, imported.id]]);
      const activate = () =>
        client.$transaction((tx) =>
          activateSelectedPlanDefinitions(tx, workspace.id, snapshot, versions, () => new Date()),
        );
      expect(await activate()).toBe(0);
      const active = await client.nutritionPlanActivation.findFirstOrThrow({
        where: { workspaceId: workspace.id, supersededAt: null },
      });
      expect(active.nutritionPlanVersionId).toBe(created.planVersionId);

      await client.nutritionPlanActivation.update({
        where: { id: active.id },
        data: { supersededAt: new Date() },
      });
      const markDeleted = (deletedAt: Date | null) =>
        client.nutritionPlan.updateMany({
          where: { workspaceId: workspace.id, planId: "imported_plan" },
          data: { deletedAt },
        });
      // A plan deleted in the app never comes back through the import.
      await markDeleted(new Date());
      expect(await activate()).toBe(0);
      expect(
        await client.nutritionPlanActivation.count({
          where: { workspaceId: workspace.id, supersededAt: null },
        }),
      ).toBe(0);
      await markDeleted(null);
      expect(await activate()).toBe(1);
      expect(
        (
          await client.nutritionPlanActivation.findFirstOrThrow({
            where: { workspaceId: workspace.id, supersededAt: null },
          })
        ).nutritionPlanVersionId,
      ).toBe(imported.id);
    }));

  it("adds meals only from the standard list and keeps stored names", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const deps = dependencies(client, workspace.id);
      const free = commonWeek();
      const refused = await saveNutritionPlan(deps, {
        planId: randomUUID(),
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: {
          ...free,
          meals: [...free.meals, { ...free.meals[1]!, id: "brunch", label: "Brunch" }],
        },
      });
      expect(refused).toEqual({
        status: "invalid",
        issues: [{ itemId: "brunch", field: "label", code: "invalid" }],
      });
      // A standard ID with another name is refused too.
      expect(
        await saveNutritionPlan(deps, {
          planId: randomUUID(),
          expectedRevision: null,
          idempotencyKey: randomUUID(),
          composition: {
            ...free,
            meals: [{ ...free.meals[0]!, label: "Café" }, free.meals[1]!],
          },
        }),
      ).toMatchObject({ status: "invalid" });

      // A stored meal with another name keeps it and can still be edited.
      const created = await create(client, workspace.id);
      const meal = await client.mealDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: created.planVersionId, mealId: "lunch" },
      });
      await client.$executeRaw`ALTER TABLE meal_definition DISABLE TRIGGER USER`;
      await client.mealDefinition.update({ where: { id: meal.id }, data: { label: "Pós-treino" } });
      await client.$executeRaw`ALTER TABLE meal_definition ENABLE TRIGGER USER`;
      const opened = (await getNutritionPlanComposition(deps, {
        planVersionId: created.planVersionId,
      }))!;
      const lunch = opened.composition.meals[1]!;
      expect(lunch.label).toBe("Pós-treino");
      const saved = await saveNutritionPlan(deps, {
        planId: created.planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: {
          ...opened.composition,
          meals: [opened.composition.meals[0]!, { ...lunch, note: "Depois do treino" }],
        },
      });
      expect(saved).toMatchObject({ status: "saved", revision: 2 });
    }));

  it("activates only a plan with a day type, meal, and option, and keeps the active plan so", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const deps = dependencies(client, workspace.id);
      const named = await create(client, workspace.id, {
        name: "Só o nome",
        dayTypes: [],
        meals: [],
      });
      expect(await activateNutritionPlan(deps, { planVersionId: named.planVersionId })).toEqual({
        status: "incomplete",
      });
      const full = await create(client, workspace.id);
      expect(await activateNutritionPlan(deps, { planVersionId: full.planVersionId })).toEqual({
        status: "saved",
      });
      const week = commonWeek();
      const emptied = await saveNutritionPlan(deps, {
        planId: full.planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: {
          ...week,
          meals: week.meals.map((meal) => ({ ...meal, options: [] })),
        },
      });
      expect(emptied).toEqual({ status: "incomplete_active" });
      expect(
        await client.nutritionPlan.findFirstOrThrow({ where: { planId: full.planId } }),
      ).toMatchObject({
        revision: 1,
      });
      // A plan that is not active may be saved incomplete.
      expect(
        await saveNutritionPlan(deps, {
          planId: named.planId,
          expectedRevision: 1,
          idempotencyKey: randomUUID(),
          composition: { name: "Ainda incompleto", dayTypes: [], meals: [] },
        }),
      ).toMatchObject({ status: "saved" });
    }));
});
