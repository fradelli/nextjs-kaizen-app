import { randomUUID } from "node:crypto";

import type { Client } from "pg";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getTrainingDay } from "@/features/training/application/get-training-day";
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import {
  getTrainingPlanComposition,
  saveTrainingPlan,
} from "@/features/training/application/save-training-plan";
import {
  loadActiveTrainingPlanForSchedule,
  readScheduledTrainingDay,
} from "@/features/training/data/ensure-scheduled-training-day";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import { parseCivilDate } from "@/features/training/domain/training-day.rules";
import type { PrismaClient } from "@/generated/prisma/client";
import { activateTrainingPlan, createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

// Fixed IDs of the data written with the schema before the migration.
const id = {
  workspace: "00000000-0000-4000-8000-000000000001",
  library: "00000000-0000-4000-8000-000000000011",
  metadata: "00000000-0000-4000-8000-000000000012",
  batchV1: "00000000-0000-4000-8000-000000000013",
  batchV2: "00000000-0000-4000-8000-000000000014",
  exercise: "00000000-0000-4000-8000-000000000021",
  v1: "00000000-0000-4000-8000-000000000031",
  v2: "00000000-0000-4000-8000-000000000032",
  app: "00000000-0000-4000-8000-000000000033",
  sessionV1: "00000000-0000-4000-8000-000000000041",
  sessionV2: "00000000-0000-4000-8000-000000000042",
  sessionApp: "00000000-0000-4000-8000-000000000043",
  itemV1: "00000000-0000-4000-8000-000000000051",
  itemV2: "00000000-0000-4000-8000-000000000052",
  itemApp: "00000000-0000-4000-8000-000000000053",
  appPlan: "00000000-0000-4000-8000-000000000061",
  oldActivation: "00000000-0000-4000-8000-000000000071",
  activation: "00000000-0000-4000-8000-000000000072",
  assignment: "00000000-0000-4000-8000-000000000081",
  execution: "00000000-0000-4000-8000-000000000082",
  exerciseExecution: "00000000-0000-4000-8000-000000000083",
  activity: "00000000-0000-4000-8000-000000000091",
  activityExercise: "00000000-0000-4000-8000-000000000092",
  appActivity: "00000000-0000-4000-8000-000000000093",
  appActivityExercise: "00000000-0000-4000-8000-000000000094",
};
const dose = `{"source_text":"4-6","minimum":4,"maximum":6,"unit":"repetitions","scope":"total","qualifier":null}`;
const date = "2026-12-14";

/** Imported plan with two versions, a plan saved in the app, workouts recorded on both. */
async function seedPreviousSchema(admin: Client) {
  const batch = (batchId: string, kind: string, path: string) =>
    admin.query(
      `INSERT INTO import_batch (id, source_kind, source_path, source_sha256, source_schema_version, application_commit, source_document, started_at, finished_at, result)
       VALUES ($1, $2, $3, $4, '1.0.0', $5, '{}', '2026-12-01', '2026-12-01', 'completed')`,
      [batchId, kind, path, batchId.replaceAll("-", "").padEnd(64, "a"), "1".repeat(40)],
    );
  await admin.query(`INSERT INTO workspace (id) VALUES ($1)`, [id.workspace]);
  await batch(id.library, "exercise_library", "data/library.json");
  await batch(id.metadata, "execution_metadata", "data/metadata.json");
  await batch(id.batchV1, "training_plan", "data/plans/strength-v1.json");
  await batch(id.batchV2, "training_plan", "data/plans/strength-v2.json");
  await admin.query(
    `INSERT INTO exercise_definition (id, exercise_id, library_import_batch_id, metadata_import_batch_id, name_pt, definition, measurement_type, load_applicable, load_unit, normalization_rule)
     VALUES ($1, 'squat', $2, $3, 'Agachamento', '{"how_to":["x"],"cues":["y"],"risks":null}', 'repetitions', true, 'kg', $4)`,
    [id.exercise, id.library, id.metadata, `{"prescriptions":[${dose}]}`],
  );
  const version = (versionId: string, label: string, batchId: string | null, planId = "strength") =>
    admin.query(
      `INSERT INTO training_plan_version (id, plan_id, version, source_status, source_created_on, source_updated_on, import_batch_id)
       VALUES ($1, $2, $3, 'active', '2026-12-01', '2026-12-01', $4)`,
      [versionId, planId, label, batchId],
    );
  await version(id.v1, "1.9.0", id.batchV1);
  await version(id.v2, "1.10.0", id.batchV2);
  await version(id.app, "revision-1", null, id.appPlan);
  for (const [sessionId, versionId, itemId] of [
    [id.sessionV1, id.v1, id.itemV1],
    [id.sessionV2, id.v2, id.itemV2],
    [id.sessionApp, id.app, id.itemApp],
  ] as const) {
    await admin.query(
      `INSERT INTO training_session_definition (id, training_plan_version_id, session_id, name, target_duration_minutes)
       VALUES ($1, $2, 'lower_a', 'Inferior A', 45)`,
      [sessionId, versionId],
    );
    await admin.query(
      `INSERT INTO training_exercise_definition (id, training_plan_version_id, session_definition_id, exercise_definition_id, ordinal, sets, prescribed_text, normalized_dose)
       VALUES ($1, $2, $3, $4, 1, 2, '4-6', $5)`,
      [itemId, versionId, sessionId, id.exercise, dose],
    );
  }
  await admin.query(
    `INSERT INTO training_set_prescription (training_plan_version_id, session_definition_id, exercise_prescription_id, logical_id, position, kind, target_minimum, target_maximum, load_kg, rest_seconds)
     VALUES ($1, $2, $3, 'set-1', 1, 'work', 4, 6, 40, 90)`,
    [id.app, id.sessionApp, id.itemApp],
  );
  await admin.query(
    `INSERT INTO training_plan (id, workspace_id, plan_id, current_version_id, revision) VALUES ($1::uuid, $2, $1::text, $3, 1)`,
    [id.appPlan, id.workspace, id.app],
  );
  await admin.query(
    `INSERT INTO training_plan_name (workspace_id, plan_id, name) VALUES ($1, 'strength', 'Força'), ($1, $2, 'Areia')`,
    [id.workspace, id.appPlan],
  );
  await admin.query(
    `INSERT INTO training_session_name (workspace_id, plan_id, session_id, name) VALUES ($1, 'strength', 'lower_a', 'Pernas')`,
    [id.workspace],
  );
  // The older activation chose version 2; the current one chose version 1.
  await admin.query(
    `INSERT INTO plan_activation (id, domain, logical_environment, training_plan_version_id, activated_at, superseded_at)
     VALUES ($1, 'training', 'local', $2, '2026-12-02', '2026-12-03'), ($3, 'training', 'local', $4, '2026-12-03', NULL)`,
    [id.oldActivation, id.v2, id.activation, id.v1],
  );
  await admin.query(
    `INSERT INTO daily_training_assignment (id, workspace_id, civil_date, kind, training_plan_version_id, main_session_id)
     VALUES ($1, $2, $3, 'training', $4, $5)`,
    [id.assignment, id.workspace, date, id.v1, id.sessionV1],
  );
  await admin.query(
    `INSERT INTO training_execution (id, workspace_id, assignment_id, training_plan_version_id, status) VALUES ($1, $2, $3, $4, 'not_started')`,
    [id.execution, id.workspace, id.assignment, id.v1],
  );
  await admin.query(
    `INSERT INTO training_exercise_execution (id, workspace_id, training_execution_id, training_plan_version_id, session_definition_id, exercise_definition_id, role, item_status)
     VALUES ($1, $2, $3, $4, $5, $6, 'main', 'pending')`,
    [id.exerciseExecution, id.workspace, id.execution, id.v1, id.sessionV1, id.itemV1],
  );
  for (const [activityId, exerciseId, versionId, sessionId, itemId, assignmentId] of [
    [id.activity, id.activityExercise, id.v1, id.sessionV1, id.itemV1, id.assignment],
    [id.appActivity, id.appActivityExercise, id.app, id.sessionApp, id.itemApp, null],
  ] as const) {
    await admin.query(
      `INSERT INTO training_day_activity (id, workspace_id, civil_date, type, source, name, status, started_at, completed_at, assignment_id, training_plan_version_id, session_definition_id)
       VALUES ($1, $2, $3, 'structured_training', 'plan', 'Inferior A', 'completed', '2026-12-14T12:00:00Z', '2026-12-14T12:45:00Z', $4, $5, $6)`,
      [activityId, id.workspace, date, assignmentId, versionId, sessionId],
    );
    await admin.query(
      `INSERT INTO training_activity_exercise_execution (id, workspace_id, activity_id, training_plan_version_id, session_definition_id, exercise_definition_id, role, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'main', '2026-12-14T12:30:00Z')`,
      [exerciseId, id.workspace, activityId, versionId, sessionId, itemId],
    );
  }
}

/** Every row the migration may touch, without the new workspace column. */
const comparedTables = [
  "workspace",
  "import_batch",
  "exercise_definition",
  "training_plan_version",
  "training_session_definition",
  "training_exercise_definition",
  "training_set_prescription",
  "training_plan",
  "training_plan_name",
  "training_session_name",
  "plan_activation",
  "daily_training_assignment",
  "training_execution",
  "training_exercise_execution",
  "training_day_activity",
  "training_activity_exercise_execution",
];
const addedWorkspaceColumn = new Set([
  "training_plan_version",
  "training_session_definition",
  "training_exercise_definition",
  "training_set_prescription",
]);

/** Columns that later migrations add; they are not part of this migration. */
const laterColumns: Readonly<Record<string, readonly string[]>> = {
  training_plan: ["deleted_at", "position"],
  training_set_prescription: ["duration_seconds"],
  training_day_activity: ["original_version_id"],
};

async function readRows(read: (sql: string) => Promise<unknown[]>) {
  const rows: Record<string, unknown[]> = {};
  for (const table of comparedTables) {
    const drop =
      (addedWorkspaceColumn.has(table) ? ` - 'workspace_id'` : "") +
      (laterColumns[table] ?? []).map((column) => ` - '${column}'`).join("");
    rows[table] = await read(
      `SELECT to_jsonb(t)${drop} AS row FROM "${table}" t ORDER BY to_jsonb(t)->>'id', to_jsonb(t)::text`,
    );
  }
  return rows;
}

describe("KZ-E17-T08 migration of training plans to their workspace", () => {
  it("keeps every ID and link, assigns the content to the workspace, and moves the active plan", async () => {
    let before: Record<string, unknown[]> = {};
    await withImportDatabase(
      async (client) => {
        const read = (sql: string) =>
          client.$queryRawUnsafe<{ row: unknown }[]>(sql).then((rows) => rows.map((r) => r.row));
        const after = await readRows(read);
        const imported = await client.trainingPlan.findFirstOrThrow({
          where: { planId: "strength" },
        });
        // The only new training_plan row is the imported plan; it shows its active version.
        expect(after.training_plan).toHaveLength(2);
        expect(imported).toMatchObject({
          workspaceId: id.workspace,
          currentVersionId: id.v1,
          revision: 0,
        });
        after.training_plan = after.training_plan!.filter(
          (row) => (row as { id: string }).id !== imported.id,
        );
        expect(after).toEqual(before);
        for (const table of addedWorkspaceColumn)
          expect(await read(`SELECT DISTINCT workspace_id AS row FROM "${table}"`)).toEqual([
            id.workspace,
          ]);
        // Same IDs and dates as the previous activation rows; plan_activation is unchanged.
        expect(
          await client.trainingPlanActivation.findMany({ orderBy: { activatedAt: "asc" } }),
        ).toMatchObject([
          { id: id.oldActivation, trainingPlanVersionId: id.v2, supersededAt: expect.any(Date) },
          { id: id.activation, trainingPlanVersionId: id.v1, supersededAt: null },
        ]);
        // A recorded workout opens with the content it was recorded with.
        const day = await new PrismaTrainingRepository(client).findTrainingDay({
          workspaceId: id.workspace,
          civilDate: parseCivilDate(date),
        });
        expect(day.activities.map((activity) => [activity.id, activity.plan?.version])).toEqual(
          expect.arrayContaining([
            [id.activity, "1.9.0"],
            [id.appActivity, "revision-1"],
          ]),
        );
        expect(
          day.activities.find((activity) => activity.id === id.activity)?.session,
        ).toMatchObject({ name: "Pernas", exercises: [{ prescriptionId: id.itemV1 }] });
      },
      {
        beforePlansPerWorkspace: async (admin) => {
          await seedPreviousSchema(admin);
          before = await readRows((sql) =>
            admin.query<{ row: unknown }>(sql).then((result) => result.rows.map((r) => r.row)),
          );
        },
      },
    );
  });

  it.each([
    ["two workspaces", `INSERT INTO workspace DEFAULT VALUES`, /TRAINING_PLAN_OWNER_AMBIGUOUS/],
    [
      "environments with different active plans",
      `INSERT INTO plan_activation (domain, logical_environment, training_plan_version_id, activated_at) VALUES ('training', 'preview', '${id.v2}', '2026-12-04')`,
      /ACTIVE_TRAINING_PLAN_AMBIGUOUS/,
    ],
    [
      "a name of a plan that does not exist",
      `INSERT INTO training_plan_name (workspace_id, plan_id, name) VALUES ('${id.workspace}', 'missing', 'Sem plano')`,
      /TRAINING_PLAN_NAME_WITHOUT_PLAN/,
    ],
  ])("stops without changes for %s", async (_case, extra, message) => {
    let failure: unknown;
    let columns: unknown[] = [];
    await withImportDatabase(
      async () => {
        throw new Error("The migration should have stopped.");
      },
      {
        beforePlansPerWorkspace: async (admin) => {
          await seedPreviousSchema(admin);
          await admin.query(extra);
          await admin.query("BEGIN");
          try {
            await admin.query(
              (await import("node:fs")).readFileSync(
                "prisma/migrations/20261221010000_training_plans_per_workspace/migration.sql",
                "utf8",
              ),
            );
          } catch (error) {
            failure = error;
          }
          await admin.query("ROLLBACK");
          columns = (
            await admin.query(
              `SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'training_plan_version' AND column_name = 'workspace_id'`,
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
      expect(await client.trainingPlanVersion.count()).toBe(0);
      expect(await client.workspace.count()).toBe(0);
    }));
});

/** A second workspace with its own copy of the fixture's plan: same plan ID and version. */
async function createSecondWorkspacePlan(client: PrismaClient, workspaceId: string) {
  const source = await client.trainingPlanVersion.findFirstOrThrow({
    where: { planId: "test_training", version: "1" },
    include: {
      trainingSessionDefinition_plan: { include: { trainingExerciseDefinition_session: true } },
    },
  });
  const version = await client.trainingPlanVersion.create({
    data: {
      workspaceId,
      planId: source.planId,
      version: source.version,
      sourceStatus: source.sourceStatus,
      sourceCreatedOn: source.sourceCreatedOn,
      sourceUpdatedOn: source.sourceUpdatedOn,
      importBatchId: null,
    },
  });
  for (const session of source.trainingSessionDefinition_plan) {
    const copy = await client.trainingSessionDefinition.create({
      data: {
        workspaceId,
        trainingPlanVersionId: version.id,
        sessionId: session.sessionId,
        name: `${session.name} (B)`,
        targetDurationMinutes: session.targetDurationMinutes,
        assignmentRole: session.assignmentRole,
      },
    });
    for (const item of session.trainingExerciseDefinition_session)
      await client.trainingExerciseDefinition.create({
        data: {
          workspaceId,
          trainingPlanVersionId: version.id,
          sessionDefinitionId: copy.id,
          exerciseDefinitionId: item.exerciseDefinitionId,
          ordinal: item.ordinal,
          sets: item.sets,
          prescribedText: item.prescribedText,
          normalizedDose: item.normalizedDose ?? {},
        },
      });
  }
  await client.trainingPlan.create({
    data: {
      id: randomUUID(),
      workspaceId,
      planId: source.planId,
      currentVersionId: version.id,
      revision: 0,
    },
  });
  return version;
}

describe("training plans of two workspaces", () => {
  it("lists, opens, saves, activates, and schedules each workspace's plans only", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const a = fixture.workspace.id;
      const b = fixture.anotherWorkspace.id;
      const planB = await createSecondWorkspacePlan(client, b);
      const catalog = new PrismaTrainingPlanCatalogRepository(client);
      const list = (workspaceId: string) =>
        listTrainingPlans({ repository: catalog, resolveWorkspace: () => ({ workspaceId }) });

      // Both workspaces hold plan "test_training" version 1; each lists its own.
      expect((await list(a)).map((plan) => plan.id)).toEqual([fixture.otherTrainingPlan.id]);
      expect((await list(b)).map((plan) => plan.id)).toEqual([planB.id]);

      // Neither can open, rename, edit, or activate the other's plan.
      expect(await catalog.findTrainingPlanVersion(planB.id, a)).toBeNull();
      expect(await catalog.findTrainingPlanVersion(fixture.trainingPlan.id, b)).toBeNull();
      await expect(
        catalog.renameTrainingWorkout({
          workspaceId: a,
          planVersionId: planB.id,
          sessionId: "test_main",
          name: "Outro",
        }),
      ).resolves.toEqual({ status: "not_found" });
      await expect(
        catalog.activateTrainingPlanVersion({ workspaceId: a, planVersionId: planB.id }),
      ).resolves.toEqual({ status: "not_found" });
      const composition = (workspaceId: string) => ({
        repository: new PrismaTrainingPlanCompositionRepository(client),
        resolveWorkspace: () => ({ workspaceId }),
      });
      expect(
        await getTrainingPlanComposition(composition(a), { planVersionId: planB.id }),
      ).toBeNull();
      const opened = await getTrainingPlanComposition(composition(b), {
        planVersionId: planB.id,
      });
      expect(opened).toMatchObject({ planVersionId: planB.id, revision: 0 });

      // Saving in B changes only B's plan.
      const saved = await saveTrainingPlan(composition(b), {
        planId: "test_training",
        expectedRevision: 0,
        idempotencyKey: randomUUID(),
        composition: { ...opened!.composition, name: "Plano B" },
      });
      expect(saved).toMatchObject({ status: "saved", revision: 1 });
      expect(
        await client.trainingPlan.findUniqueOrThrow({
          where: { workspaceId_planId: { workspaceId: a, planId: "test_training" } },
        }),
      ).toMatchObject({ revision: 0, currentVersionId: fixture.otherTrainingPlan.id });
      expect(await client.trainingPlanName.count({ where: { workspaceId: a } })).toBe(0);

      // Activating in A leaves B without an active plan, and the reverse.
      await expect(
        catalog.activateTrainingPlanVersion({
          workspaceId: a,
          planVersionId: fixture.trainingPlan.id,
        }),
      ).resolves.toEqual({ status: "saved" });
      const day = parseCivilDate("2026-12-21");
      expect((await loadActiveTrainingPlanForSchedule(client as never, a))?.id).toBe(
        fixture.trainingPlan.id,
      );
      expect(await loadActiveTrainingPlanForSchedule(client as never, b)).toBeNull();
      // A workspace without an active plan has an empty calendar, without an error.
      await expect(
        client.$transaction((tx) =>
          readScheduledTrainingDay(tx, { workspaceId: b, civilDate: day }),
        ),
      ).resolves.toBeUndefined();
      const repository = new PrismaTrainingRepository(client);
      await expect(
        getTrainingDay(
          { repository, resolveWorkspace: () => ({ workspaceId: b }) },
          { civilDate: "2026-12-21" },
        ),
      ).resolves.toMatchObject({ state: "unavailable", reason: "active_plan_not_found" });

      const savedB = saved.status === "saved" ? saved.planVersionId : "";
      await expect(
        catalog.activateTrainingPlanVersion({ workspaceId: b, planVersionId: savedB }),
      ).resolves.toEqual({ status: "saved" });
      expect(
        await client.trainingPlanActivation.findMany({
          where: { supersededAt: null },
          orderBy: { activatedAt: "asc" },
          select: { workspaceId: true, trainingPlanVersionId: true },
        }),
      ).toEqual([
        { workspaceId: a, trainingPlanVersionId: fixture.trainingPlan.id },
        { workspaceId: b, trainingPlanVersionId: savedB },
      ]);
      expect((await repository.findActiveTrainingPlan(a))?.databaseId).toBe(
        fixture.trainingPlan.id,
      );
    }));

  it("rejects records and activations that point to a plan of another workspace", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const b = fixture.anotherWorkspace.id;
      const planB = await createSecondWorkspacePlan(client, b);
      const sessionB = await client.trainingSessionDefinition.findFirstOrThrow({
        where: { trainingPlanVersionId: planB.id, sessionId: "test_main" },
      });
      const attempts = [
        // A record of A that names B's plan.
        client.trainingDayActivity.create({
          data: {
            workspaceId: fixture.workspace.id,
            civilDate: fixture.date,
            type: "structured_training",
            name: "Cruzado",
            trainingPlanVersionId: planB.id,
            sessionDefinitionId: sessionB.id,
          },
        }),
        // A record of B that names A's plan.
        client.dailyTrainingAssignment.create({
          data: {
            workspaceId: b,
            civilDate: fixture.date,
            kind: "training",
            trainingPlanVersionId: fixture.trainingPlan.id,
            mainSessionId: fixture.mainSession.id,
          },
        }),
        client.trainingPlanActivation.create({
          data: {
            workspaceId: b,
            trainingPlanVersionId: fixture.trainingPlan.id,
            activatedAt: new Date(),
          },
        }),
        client.trainingSessionDefinition.create({
          data: {
            workspaceId: b,
            trainingPlanVersionId: fixture.trainingPlan.id,
            sessionId: "intruder",
            name: "Intrusa",
            targetDurationMinutes: 10,
          },
        }),
        client.trainingPlanName.create({
          data: { workspaceId: b, planId: "missing", name: "Sem plano" },
        }),
      ];
      for (const attempt of attempts) await expect(attempt).rejects.toThrow();
      // A used version keeps its content even without an import batch.
      await activateTrainingPlan(client, planB.id);
      await client.trainingDayActivity.create({
        data: {
          workspaceId: b,
          civilDate: fixture.date,
          type: "structured_training",
          name: "Treino B",
          trainingPlanVersionId: planB.id,
          sessionDefinitionId: sessionB.id,
        },
      });
      await expect(
        client.trainingExerciseDefinition.deleteMany({
          where: { trainingPlanVersionId: planB.id },
        }),
      ).rejects.toThrow(/HISTORY_DELETE_FORBIDDEN/);
    }));
});
