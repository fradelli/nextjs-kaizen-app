import { readFileSync } from "node:fs";

import type { Client } from "pg";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { PrismaClient } from "@/generated/prisma/client";
import { createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

// Fixed IDs of the data written with the schema before the migration.
const id = {
  workspace: "00000000-0000-4000-8000-000000000101",
  batchV1: "00000000-0000-4000-8000-000000000111",
  batchV2: "00000000-0000-4000-8000-000000000112",
  pointer: "00000000-0000-4000-8000-000000000113",
  v1: "00000000-0000-4000-8000-000000000121",
  v2: "00000000-0000-4000-8000-000000000122",
  dayType: "00000000-0000-4000-8000-000000000131",
  dayTypeV2: "00000000-0000-4000-8000-000000000132",
  meal: "00000000-0000-4000-8000-000000000141",
  mealV2: "00000000-0000-4000-8000-000000000142",
  option: "00000000-0000-4000-8000-000000000151",
  reference: "00000000-0000-4000-8000-000000000152",
  optionV2: "00000000-0000-4000-8000-000000000153",
  oldActivation: "00000000-0000-4000-8000-000000000161",
  activation: "00000000-0000-4000-8000-000000000162",
  assignment: "00000000-0000-4000-8000-000000000171",
  mealExecution: "00000000-0000-4000-8000-000000000181",
};
// Synthetic plan content kept only in the source document of the import.
const documentV1 = {
  plan_id: "test_nutrition",
  approval: { actor: "owner", approved_at: "2026-09-02", scope: "synthetic" },
  use_policy: { purpose: "synthetic", change_rule: "review" },
  carbohydrate_modules: [{ id: "module_a", label: "Módulo sintético" }],
  food_preferences: ["synthetic_food"],
  unknowns: { body_mass_kg: null },
};
// The second version has no approval and no unknowns; they must stay absent.
const documentV2 = {
  plan_id: "test_nutrition",
  use_policy: { purpose: "synthetic v2" },
  carbohydrate_modules: [],
  food_preferences: [],
};

/** Imported plan with two versions, two activations, an assignment, and a meal execution. */
async function seedPreviousSchema(admin: Client) {
  const batch = (batchId: string, kind: string, path: string, document: object) =>
    admin.query(
      `INSERT INTO import_batch (id, source_kind, source_path, source_sha256, source_schema_version, application_commit, source_document, started_at, finished_at, result)
       VALUES ($1, $2, $3, $4, '1.0.0', $5, $6, '2026-12-01', '2026-12-01', 'completed')`,
      [batchId, kind, path, batchId.replaceAll("-", "").padEnd(64, "a"), "1".repeat(40), document],
    );
  await admin.query(`INSERT INTO workspace (id) VALUES ($1)`, [id.workspace]);
  await batch(id.batchV1, "nutrition_plan", "data/nutrition/plans/test-v1.json", documentV1);
  await batch(id.batchV2, "nutrition_plan", "data/nutrition/plans/test-v2.json", documentV2);
  await batch(id.pointer, "nutrition_pointer", "data/nutrition/active.json", {});
  const version = (versionId: string, label: string, batchId: string) =>
    admin.query(
      `INSERT INTO nutrition_plan_version (id, plan_id, version, lifecycle_status, professional_status, source_created_on, source_updated_on, effective_from, timezone, import_batch_id)
       VALUES ($1, 'test_nutrition', $2, 'active', 'not_validated', '2026-09-02', '2026-09-02', '2026-09-02', 'America/Sao_Paulo', $3)`,
      [versionId, label, batchId],
    );
  await version(id.v1, "1.9.0", id.batchV1);
  await version(id.v2, "1.10.0", id.batchV2);
  for (const [versionId, dayTypeId, mealId, optionId] of [
    [id.v1, id.dayType, id.meal, id.option],
    [id.v2, id.dayTypeV2, id.mealV2, id.optionV2],
  ] as const) {
    await admin.query(
      `INSERT INTO nutrition_day_type_definition (id, nutrition_plan_version_id, day_type_id, ordinal, label, energy_band_id, minimum_kcal, maximum_kcal, energy_band_status, minimum_modules, maximum_modules, meal_rule)
       VALUES ($1, $2, 'light', 1, 'Dia leve', 'light_band', 1800, 2200, 'not_validated', 2, 4, 'rule')`,
      [dayTypeId, versionId],
    );
    await admin.query(
      `INSERT INTO meal_definition (id, nutrition_plan_version_id, meal_id, ordinal, label, default_time, required, timing_rules)
       VALUES ($1, $2, 'breakfast', 1, 'Café da manhã', '08:00', true, '[]')`,
      [mealId, versionId],
    );
    await admin.query(
      `INSERT INTO nutrition_day_type_meal (nutrition_plan_version_id, day_type_id, meal_id, ordinal) VALUES ($1, $2, $3, 1)`,
      [versionId, dayTypeId, mealId],
    );
    await admin.query(
      `INSERT INTO meal_option_definition (id, nutrition_plan_version_id, meal_definition_id, option_id, ordinal, label, items)
       VALUES ($1, $2, $3, 'option_a', 1, 'Opção A', '[]')`,
      [optionId, versionId, mealId],
    );
  }
  await admin.query(
    `INSERT INTO meal_option_definition (id, nutrition_plan_version_id, meal_definition_id, option_id, ordinal, label, reference_option_id)
     VALUES ($1, $2, $3, 'option_b', 2, 'Opção B', $4)`,
    [id.reference, id.v1, id.meal, id.option],
  );
  // The older activation chose version 2; the current one chose version 1.
  await admin.query(
    `INSERT INTO plan_activation (id, domain, logical_environment, nutrition_plan_version_id, pointer_import_batch_id, activated_at, superseded_at)
     VALUES ($1, 'nutrition', 'local', $2, $5, '2026-12-02', '2026-12-03'), ($3, 'nutrition', 'local', $4, $5, '2026-12-03', NULL)`,
    [id.oldActivation, id.v2, id.activation, id.v1, id.pointer],
  );
  await admin.query(
    `INSERT INTO daily_nutrition_assignment (id, workspace_id, civil_date, nutrition_plan_version_id, day_type_id) VALUES ($1, $2, '2026-12-14', $3, $4)`,
    [id.assignment, id.workspace, id.v1, id.dayType],
  );
  await admin.query(
    `INSERT INTO meal_execution (id, workspace_id, assignment_id, nutrition_plan_version_id, meal_definition_id, status, option_definition_id)
     VALUES ($1, $2, $3, $4, $5, 'followed_plan', $6)`,
    [id.mealExecution, id.workspace, id.assignment, id.v1, id.meal, id.option],
  );
}

const comparedTables = [
  "workspace",
  "import_batch",
  "plan_activation",
  "nutrition_plan_version",
  "nutrition_day_type_definition",
  "meal_definition",
  "nutrition_day_type_meal",
  "meal_option_definition",
  "daily_nutrition_assignment",
  "meal_execution",
];
// Columns the migration adds; every other value must be unchanged.
const addedColumns: Record<string, string[]> = {
  nutrition_plan_version: [
    "workspace_id",
    "approval",
    "use_policy",
    "carbohydrate_modules",
    "food_preferences",
    "unknowns",
  ],
  nutrition_day_type_definition: ["workspace_id"],
  meal_definition: ["workspace_id"],
  nutrition_day_type_meal: ["workspace_id"],
  meal_option_definition: ["workspace_id"],
};

// Columns that later migrations add (KZ-E07-T03); they are null for every existing row.
const laterColumns: Record<string, string[]> = {
  meal_execution: ["chosen_option_definition_id", "items"],
};

async function readRows(read: (sql: string) => Promise<unknown[]>) {
  const rows: Record<string, unknown[]> = {};
  for (const table of comparedTables) {
    const drop = [...(addedColumns[table] ?? []), ...(laterColumns[table] ?? [])]
      .map((column) => ` - '${column}'`)
      .join("");
    rows[table] = await read(
      `SELECT to_jsonb(t)${drop} AS row FROM "${table}" t ORDER BY to_jsonb(t)->>'id', to_jsonb(t)::text`,
    );
  }
  return rows;
}

const migration = readFileSync(
  "prisma/migrations/20261221020000_nutrition_plans_per_workspace/migration.sql",
  "utf8",
);

describe("KZ-E17-T09 migration of nutrition plans to their workspace", () => {
  it("keeps every ID and link, copies the imported content, and moves the active plan", async () => {
    let before: Record<string, unknown[]> = {};
    await withImportDatabase(
      async (client) => {
        const read = (sql: string) =>
          client.$queryRawUnsafe<{ row: unknown }[]>(sql).then((rows) => rows.map((r) => r.row));
        expect(await readRows(read)).toEqual(before);
        for (const table of Object.keys(addedColumns))
          expect(await read(`SELECT DISTINCT workspace_id AS row FROM "${table}"`)).toEqual([
            id.workspace,
          ]);
        // The copied content equals its source; an absent key stays absent.
        const versions = await client.nutritionPlanVersion.findMany({ orderBy: { id: "asc" } });
        expect(versions[0]).toMatchObject({
          id: id.v1,
          approval: documentV1.approval,
          usePolicy: documentV1.use_policy,
          carbohydrateModules: documentV1.carbohydrate_modules,
          foodPreferences: documentV1.food_preferences,
          unknowns: documentV1.unknowns,
        });
        expect(versions[1]).toMatchObject({
          id: id.v2,
          approval: null,
          usePolicy: documentV2.use_policy,
          carbohydrateModules: [],
          foodPreferences: [],
          unknowns: null,
        });
        // One plan row, showing the active version although version 2 is newer.
        expect(await client.nutritionPlan.findMany()).toMatchObject([
          { workspaceId: id.workspace, planId: "test_nutrition", currentVersionId: id.v1 },
        ]);
        expect(
          await client.nutritionPlanActivation.findMany({ orderBy: { activatedAt: "asc" } }),
        ).toMatchObject([
          { id: id.oldActivation, nutritionPlanVersionId: id.v2, supersededAt: expect.any(Date) },
          { id: id.activation, nutritionPlanVersionId: id.v1, supersededAt: null },
        ]);
        // The recorded meal still opens with its plan content.
        const execution = await client.mealExecution.findUniqueOrThrow({
          where: { id: id.mealExecution },
          include: { meal: true, option: true, assignment: { include: { dayType: true } } },
        });
        expect(execution).toMatchObject({
          meal: { label: "Café da manhã" },
          option: { label: "Opção A" },
          assignment: { dayType: { label: "Dia leve", minimumKcal: 1800 } },
        });
      },
      {
        beforeNutritionPlansPerWorkspace: async (admin) => {
          await seedPreviousSchema(admin);
          before = await readRows((sql) =>
            admin.query<{ row: unknown }>(sql).then((result) => result.rows.map((r) => r.row)),
          );
        },
      },
    );
  });

  it.each([
    ["two workspaces", `INSERT INTO workspace DEFAULT VALUES`, /NUTRITION_PLAN_OWNER_AMBIGUOUS/],
    [
      "environments with different active plans",
      `INSERT INTO plan_activation (domain, logical_environment, nutrition_plan_version_id, pointer_import_batch_id, activated_at) VALUES ('nutrition', 'preview', '${id.v2}', '${id.pointer}', '2026-12-04')`,
      /ACTIVE_NUTRITION_PLAN_AMBIGUOUS/,
    ],
  ])("stops without changes for %s", async (_case, extra, message) => {
    let failure: unknown;
    let columns: unknown[] = [];
    await withImportDatabase(
      async () => {
        throw new Error("The migration should have stopped.");
      },
      {
        beforeNutritionPlansPerWorkspace: async (admin) => {
          await seedPreviousSchema(admin);
          await admin.query(extra);
          await admin.query("BEGIN");
          try {
            await admin.query(migration);
          } catch (error) {
            failure = error;
          }
          await admin.query("ROLLBACK");
          columns = (
            await admin.query(
              `SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'nutrition_plan_version' AND column_name = 'workspace_id'`,
            )
          ).rows;
          throw new Error("stopped");
        },
      },
    ).catch((error: Error) => expect(error.message).toBe("stopped"));
    expect(String(failure)).toMatch(message);
    expect(columns).toEqual([]);
  });

  it("migrates a new database that has no workspace yet", () =>
    withImportDatabase(async (client) => {
      expect(await client.nutritionPlanVersion.count()).toBe(0);
      expect(await client.nutritionPlan.count()).toBe(0);
    }));
});

/** A plan written by a person: no import, energy range, modules, or professional status. */
async function createWrittenPlan(client: PrismaClient, workspaceId: string) {
  const version = await client.nutritionPlanVersion.create({
    data: {
      workspaceId,
      planId: "test_nutrition",
      version: "1",
      lifecycleStatus: "draft",
      sourceCreatedOn: new Date("2026-12-21"),
      sourceUpdatedOn: new Date("2026-12-21"),
      effectiveFrom: new Date("2026-12-21"),
      timezone: "America/Sao_Paulo",
    },
  });
  const dayType = await client.nutritionDayTypeDefinition.create({
    data: {
      workspaceId,
      nutritionPlanVersionId: version.id,
      dayTypeId: "any_day",
      ordinal: 1,
      label: "Qualquer dia",
      mealRule: "free",
    },
  });
  const meal = await client.mealDefinition.create({
    data: {
      workspaceId,
      nutritionPlanVersionId: version.id,
      mealId: "lunch",
      ordinal: 1,
      label: "Almoço",
      required: true,
      timingRules: [],
    },
  });
  await client.nutritionDayTypeMeal.create({
    data: {
      workspaceId,
      nutritionPlanVersionId: version.id,
      dayTypeId: dayType.id,
      mealId: meal.id,
      ordinal: 1,
    },
  });
  await client.nutritionPlan.create({
    data: { workspaceId, planId: "test_nutrition", currentVersionId: version.id },
  });
  return { version, dayType, meal };
}

describe("nutrition plans of two workspaces", () => {
  it("stores a plan without energy range, modules, or professional status", () =>
    withImportDatabase(async (client) => {
      const workspace = await client.workspace.create({ data: {} });
      const { version, dayType } = await createWrittenPlan(client, workspace.id);
      expect(
        await client.nutritionPlanVersion.findUniqueOrThrow({ where: { id: version.id } }),
      ).toMatchObject({
        importBatchId: null,
        professionalStatus: null,
        approval: null,
        carbohydrateModules: null,
      });
      expect(dayType).toMatchObject({
        energyBandId: null,
        minimumKcal: null,
        maximumKcal: null,
        energyBandStatus: null,
        minimumModules: null,
        maximumModules: null,
      });
      // A partial range is still rejected.
      await expect(
        client.nutritionDayTypeDefinition.create({
          data: {
            workspaceId: workspace.id,
            nutritionPlanVersionId: version.id,
            dayTypeId: "half",
            ordinal: 2,
            label: "Faixa pela metade",
            minimumKcal: 1000,
            mealRule: "free",
          },
        }),
      ).rejects.toThrow();
    }));

  it("keeps plans, activations, and records of each workspace apart", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const a = fixture.workspace.id;
      const b = fixture.anotherWorkspace.id;
      // Same plan ID and version in both workspaces.
      const planB = await createWrittenPlan(client, b);
      await client.nutritionPlanActivation.create({
        data: {
          workspaceId: a,
          nutritionPlanVersionId: fixture.nutritionPlan.id,
          activatedAt: new Date(),
        },
      });
      await client.nutritionPlanActivation.create({
        data: { workspaceId: b, nutritionPlanVersionId: planB.version.id, activatedAt: new Date() },
      });
      // One current activation per workspace.
      await expect(
        client.nutritionPlanActivation.create({
          data: {
            workspaceId: a,
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            activatedAt: new Date(),
          },
        }),
      ).rejects.toThrow();
      expect(
        await client.nutritionPlan.findMany({
          where: { workspaceId: a },
          select: { currentVersionId: true },
        }),
      ).toEqual([{ currentVersionId: fixture.nutritionPlan.id }]);

      const attempts = [
        // B points to A's plan.
        client.nutritionPlanActivation.create({
          data: {
            workspaceId: b,
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            activatedAt: new Date(),
          },
        }),
        client.dailyNutritionAssignment.create({
          data: {
            workspaceId: b,
            civilDate: new Date("2026-12-22"),
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            dayTypeId: fixture.dayTypes[0].id,
          },
        }),
        // A record of A that names B's plan.
        client.dailyNutritionAssignment.create({
          data: {
            workspaceId: a,
            civilDate: new Date("2026-12-22"),
            nutritionPlanVersionId: planB.version.id,
            dayTypeId: planB.dayType.id,
          },
        }),
        client.mealExecution.create({
          data: {
            workspaceId: a,
            assignmentId: fixture.nutritionAssignment.id,
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            mealDefinitionId: planB.meal.id,
            status: "pending",
          },
        }),
        client.mealDefinition.create({
          data: {
            workspaceId: b,
            nutritionPlanVersionId: fixture.nutritionPlan.id,
            mealId: "intruder",
            ordinal: 9,
            label: "Intrusa",
            required: false,
            timingRules: [],
          },
        }),
        client.nutritionPlan.create({
          data: { workspaceId: b, planId: "other", currentVersionId: fixture.nutritionPlan.id },
        }),
      ];
      for (const attempt of attempts) await expect(attempt).rejects.toThrow();
      // B's own records are accepted.
      const assignment = await client.dailyNutritionAssignment.create({
        data: {
          workspaceId: b,
          civilDate: new Date("2026-12-22"),
          nutritionPlanVersionId: planB.version.id,
          dayTypeId: planB.dayType.id,
        },
      });
      await expect(
        client.mealExecution.create({
          data: {
            workspaceId: b,
            assignmentId: assignment.id,
            nutritionPlanVersionId: planB.version.id,
            mealDefinitionId: planB.meal.id,
            status: "pending",
          },
        }),
      ).resolves.toMatchObject({ workspaceId: b });
    }));
});
