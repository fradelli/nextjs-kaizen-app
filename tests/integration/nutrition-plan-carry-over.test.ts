import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  getNutritionPlanComposition,
  saveNutritionPlan,
} from "@/features/nutrition/application/manage-nutrition-plans";
import { PrismaNutritionPlanRepository } from "@/features/nutrition/data/prisma-nutrition-plan-repository";
import { validateNutritionPlanComposition } from "@/features/nutrition/domain/nutrition-plan-composition.rules";
import { importVersionedPlanDefinitions } from "@/features/plan-definition-import/application/import-versioned-plan-definitions";
import { PrismaPlanDefinitionImportRepository } from "@/features/plan-definition-import/data/prisma-plan-definition-import-repository";
import { readPlanDefinitionsFromGit } from "@/features/plan-definition-import/data/read-plan-definitions-from-git";
import { validatePlanDefinitionSnapshot } from "@/features/plan-definition-import/data/validate-plan-definition-snapshot";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];

function dependencies(client: Client, workspaceId: string) {
  return {
    repository: new PrismaNutritionPlanRepository(client),
    resolveWorkspace: () => ({ workspaceId }),
  };
}

describe("saving a plan keeps what the editor does not show", () => {
  it("saves the imported plan with only a new name and keeps its content", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const snapshot = await readPlanDefinitionsFromGit(process.cwd());
      await importVersionedPlanDefinitions(
        {
          readSnapshot: async () => snapshot,
          validateSnapshot: validatePlanDefinitionSnapshot,
          repository: new PrismaPlanDefinitionImportRepository(client, workspace.id),
        },
        "local",
      );
      const deps = dependencies(client, workspace.id);
      const active = await client.nutritionPlanActivation.findFirstOrThrow({
        where: { workspaceId: workspace.id, supersededAt: null },
      });
      const opened = await getNutritionPlanComposition(deps, {
        planVersionId: active.nutritionPlanVersionId,
      });
      if (!opened) throw new Error("Imported plan not found");
      expect(opened.imported).toBe(true);
      // The owner can save the plan as it is: every limit and ID pattern accepts it.
      expect(validateNutritionPlanComposition({ ...opened.composition, name: "Plano" })).toEqual(
        [],
      );
      const saved = await saveNutritionPlan(deps, {
        planId: opened.planId,
        expectedRevision: opened.revision,
        idempotencyKey: randomUUID(),
        composition: { ...opened.composition, name: "Plano renomeado" },
      });
      if (saved.status !== "saved") throw new Error(saved.status);
      const before = await readContent(client, active.nutritionPlanVersionId);
      const after = await readContent(client, saved.planVersionId);
      expect(after.content).toEqual(before.content);
      expect(after.version).toEqual({
        ...before.version,
        approval: null,
        professionalStatus: null,
        lifecycleStatus: "authored",
        importBatchId: null,
      });
      const reopened = await getNutritionPlanComposition(deps, {
        planVersionId: saved.planVersionId,
      });
      expect(reopened?.composition).toEqual({ ...opened.composition, name: "Plano renomeado" });
    }));

  it("keeps item extras with their food only and keeps an option reference", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const extras = await seedImportedStyle(client, workspace.id);
      const deps = dependencies(client, workspace.id);
      const opened = (await getNutritionPlanComposition(deps, {
        planVersionId: extras.versionId,
      }))!;
      const breakfast = opened.composition.meals[0]!;
      // The option that reuses another one shows its items.
      expect(breakfast.options[1]!.items).toEqual(breakfast.options[0]!.items);
      expect(breakfast.options[0]!.items).toHaveLength(2);

      const unchanged = await saveNutritionPlan(deps, {
        planId: opened.planId,
        expectedRevision: opened.revision,
        idempotencyKey: randomUUID(),
        composition: { ...opened.composition, name: "Outro nome" },
      });
      if (unchanged.status !== "saved") throw new Error(unchanged.status);
      expect((await readContent(client, unchanged.planVersionId)).content).toEqual(
        (await readContent(client, extras.versionId)).content,
      );

      // Rename the first food and remove the second; the extras must not move to another food.
      const options = breakfast.options.map((option, index) =>
        index === 0
          ? {
              ...option,
              items: [{ food: "pão de forma", quantity: "2", unit: "fatia" }],
            }
          : option,
      );
      const edited = await saveNutritionPlan(deps, {
        planId: opened.planId,
        expectedRevision: opened.revision + 1,
        idempotencyKey: randomUUID(),
        composition: {
          ...opened.composition,
          name: "Outro nome",
          meals: [{ ...breakfast, options }],
        },
      });
      if (edited.status !== "saved") throw new Error(edited.status);
      const rows = await client.mealOptionDefinition.findMany({
        where: { nutritionPlanVersionId: edited.planVersionId },
        orderBy: { ordinal: "asc" },
      });
      expect(rows[0]!.items).toEqual([{ food: "pão de forma", quantity: "2", unit: "fatia" }]);
      // The second option no longer matches the first: it stores its own items with extras.
      expect(rows[1]!.referenceOptionId).toBeNull();
      expect(rows[1]!.items).toEqual(extras.mainItems);
      expect(rows[1]).toMatchObject({ followUpRule: "repetir", unknowns: ["synthetic"] });
      const meal = await client.mealDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: edited.planVersionId },
      });
      expect(meal.timingRules).toEqual(extras.timingRules);
      const dayType = await client.nutritionDayTypeDefinition.findFirstOrThrow({
        where: { nutritionPlanVersionId: edited.planVersionId },
      });
      expect(dayType).toMatchObject({
        energyBandId: "band",
        energyBandStatus: "not_validated",
        minimumModules: 2,
        maximumModules: 4,
      });
    }));
});

/** Version metadata and content without row IDs, for before-and-after comparisons. */
async function readContent(client: Client, id: string) {
  const version = await client.nutritionPlanVersion.findUniqueOrThrow({
    where: { id },
    include: {
      mealDefinition_plan: {
        orderBy: { ordinal: "asc" },
        include: { mealOptionDefinition_meal: { orderBy: { ordinal: "asc" } } },
      },
      nutritionDayTypeDefinition_plan: {
        orderBy: { ordinal: "asc" },
        include: { nutritionDayTypeMeal_dayType: { orderBy: { ordinal: "asc" } } },
      },
    },
  });
  const mealIds = new Map(version.mealDefinition_plan.map((meal) => [meal.id, meal.mealId]));
  const optionIds = new Map(
    version.mealDefinition_plan.flatMap((meal) =>
      meal.mealOptionDefinition_meal.map((option) => [option.id, option.optionId] as const),
    ),
  );
  const strip = (row: object, ...keys: string[]) =>
    Object.fromEntries(Object.entries(row).filter(([key]) => !keys.includes(key)));
  const common = ["id", "workspaceId", "nutritionPlanVersionId", "createdAt"];
  return {
    version: strip(
      version,
      ...common,
      "version",
      "sourceCreatedOn",
      "sourceUpdatedOn",
      "effectiveFrom",
      "mealDefinition_plan",
      "nutritionDayTypeDefinition_plan",
    ),
    content: {
      meals: version.mealDefinition_plan.map((meal) => ({
        ...strip(meal, ...common, "mealOptionDefinition_meal"),
        options: meal.mealOptionDefinition_meal.map((option) => ({
          ...strip(option, ...common, "mealDefinitionId", "referenceOptionId"),
          reference: option.referenceOptionId ? optionIds.get(option.referenceOptionId) : null,
        })),
      })),
      dayTypes: version.nutritionDayTypeDefinition_plan.map((dayType) => ({
        ...strip(dayType, ...common, "nutritionDayTypeMeal_dayType"),
        meals: dayType.nutritionDayTypeMeal_dayType.map((entry) => mealIds.get(entry.mealId)),
      })),
    },
  };
}

/** A synthetic plan written like an import: modules, timing rules, references, item extras. */
async function seedImportedStyle(client: Client, workspaceId: string) {
  const items = [
    {
      food: "fruta",
      quantity: null,
      unit: null,
      optional: true,
      quantity_basis: "synthetic",
      alternatives: [{ food: "suco", quantity: "1", unit: "copo" }],
    },
  ];
  const mainItems = [{ food: "pão", quantity: "2", unit: "fatia", optional: false }, ...items];
  const timingRules = [{ meal_id: "breakfast", rule: "synthetic" }];
  const day = new Date("2026-09-02T00:00:00Z");
  const version = await client.nutritionPlanVersion.create({
    data: {
      workspaceId,
      planId: "synthetic_plan",
      version: "1.0.0",
      lifecycleStatus: "active",
      professionalStatus: "not_validated",
      approval: { scope: "synthetic" },
      sourceCreatedOn: day,
      sourceUpdatedOn: day,
      effectiveFrom: day,
      timezone: "America/Sao_Paulo",
      usePolicy: { purpose: "synthetic" },
      carbohydrateModules: [{ id: "module" }],
      foodPreferences: ["synthetic"],
      unknowns: { mass: null },
    },
  });
  const owner = { workspaceId, nutritionPlanVersionId: version.id };
  const meal = await client.mealDefinition.create({
    data: {
      ...owner,
      mealId: "breakfast",
      ordinal: 1,
      label: "Café",
      required: true,
      timingRules,
    },
  });
  const main = await client.mealOptionDefinition.create({
    data: {
      ...owner,
      mealDefinitionId: meal.id,
      optionId: "main",
      ordinal: 1,
      label: "Principal",
      items: mainItems,
    },
  });
  await client.mealOptionDefinition.create({
    data: {
      ...owner,
      mealDefinitionId: meal.id,
      optionId: "same",
      ordinal: 2,
      label: "Igual",
      referenceOptionId: main.id,
      followUpRule: "repetir",
      unknowns: ["synthetic"],
    },
  });
  const dayType = await client.nutritionDayTypeDefinition.create({
    data: {
      ...owner,
      dayTypeId: "day",
      ordinal: 1,
      label: "Dia",
      energyBandId: "band",
      minimumKcal: 1800,
      maximumKcal: 2200,
      energyBandStatus: "not_validated",
      minimumModules: 2,
      maximumModules: 4,
      mealRule: "regra",
    },
  });
  await client.nutritionDayTypeMeal.create({
    data: { ...owner, dayTypeId: dayType.id, mealId: meal.id, ordinal: 1 },
  });
  await client.nutritionPlan.create({
    data: { workspaceId, planId: "synthetic_plan", currentVersionId: version.id },
  });
  return { versionId: version.id, mainItems, timingRules };
}
