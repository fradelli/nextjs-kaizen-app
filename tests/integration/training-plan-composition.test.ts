import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import {
  getTrainingPlanComposition,
  saveTrainingPlan,
} from "@/features/training/application/save-training-plan";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingPlanCompositionRepository } from "@/features/training/data/prisma-training-plan-composition-repository";
import type {
  TrainingPlanComposition,
  TrainingPlanSet,
} from "@/features/training/domain/training-plan-composition.types";
import { createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

type Client = Parameters<Parameters<typeof withImportDatabase>[0]>[0];
type Fixture = Awaited<ReturnType<typeof createDatabaseFixture>>;

// The fixture's loaded exercise stands for the squat of the acceptance scenario.
const squat = "test_total";
const sets: readonly TrainingPlanSet[] = [
  {
    id: "set-1",
    kind: "warmup",
    targetMinimum: 10,
    targetMaximum: 10,
    loadKg: "20",
    restSeconds: 45,
  },
  {
    id: "set-2",
    kind: "work",
    targetMinimum: 12,
    targetMaximum: 12,
    loadKg: "40",
    restSeconds: 90,
  },
  { id: "set-3", kind: "work", targetMinimum: 8, targetMaximum: 8, loadKg: "50", restSeconds: 120 },
];

function strengthOnSand(setList: readonly TrainingPlanSet[] = sets): TrainingPlanComposition {
  return {
    name: "Força na areia",
    workouts: [
      {
        id: "forca-a",
        role: "main",
        name: "Força A",
        targetDurationMinutes: 45,
        shortDurationMinutes: null,
        intensity: null,
        notes: null,
        preparationIds: [],
        exercises: [
          {
            id: "squat-item",
            exerciseId: squat,
            priority: null,
            notes: null,
            block: null,
            sets: setList,
          },
        ],
      },
    ],
  };
}

function withSecondRest(restSeconds: number): TrainingPlanComposition {
  return strengthOnSand(sets.map((set) => (set.id === "set-2" ? { ...set, restSeconds } : set)));
}

function dependencies(client: Client, workspaceId: string) {
  return {
    repository: new PrismaTrainingPlanCompositionRepository(client),
    environment: "local" as const,
    resolveWorkspace: () => ({ workspaceId }),
  };
}

async function snapshotOfScheduleAndActivation(client: Client) {
  return {
    activations: await client.planActivation.findMany({ orderBy: { activatedAt: "asc" } }),
    assignments: await client.dailyTrainingAssignment.findMany({ orderBy: { id: "asc" } }),
    activities: await client.trainingDayActivity.findMany({ orderBy: { id: "asc" } }),
  };
}

async function activateFixturePlan(client: Client, fixture: Fixture) {
  await client.planActivation.create({
    data: {
      domain: "training",
      logicalEnvironment: "local",
      trainingPlanVersionId: fixture.trainingPlan.id,
      activatedAt: new Date("2026-09-13T12:00:00Z"),
    },
  });
}

function restsOf(composition: TrainingPlanComposition | undefined) {
  return composition?.workouts[0]?.exercises[0]?.sets.map((set) => set.restSeconds);
}

describe("training plan creation and editing with PostgreSQL", () => {
  it("creates, reopens, repeats, and edits a plan without touching the active plan or the schedule", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      await activateFixturePlan(client, fixture);
      const before = await snapshotOfScheduleAndActivation(client);
      const deps = dependencies(client, fixture.workspace.id);
      const planId = randomUUID();
      const create = { planId, expectedRevision: null, idempotencyKey: randomUUID() };

      const created = await saveTrainingPlan(deps, { ...create, composition: strengthOnSand() });
      expect(created).toMatchObject({ status: "saved", planId, revision: 1 });
      if (created.status !== "saved") return;
      // Repeating the create request returns the same plan.
      await expect(
        saveTrainingPlan(deps, { ...create, composition: strengthOnSand() }),
      ).resolves.toEqual(created);
      expect(await client.trainingPlan.count({ where: { planId } })).toBe(1);

      // Reopening by its address shows the same order, types, doses, loads, and rests.
      const reopened = await getTrainingPlanComposition(deps, {
        planVersionId: created.planVersionId,
      });
      expect(reopened).toMatchObject({
        planId,
        planVersionId: created.planVersionId,
        revision: 1,
        active: false,
        composition: strengthOnSand(),
      });
      const plans = await listTrainingPlans({
        repository: new PrismaTrainingPlanCatalogRepository(client),
        environment: "local",
        resolveWorkspace: deps.resolveWorkspace,
      });
      expect(plans).toContainEqual(
        expect.objectContaining({
          id: created.planVersionId,
          name: "Força na areia",
          active: false,
        }),
      );

      // Changing only the second rest stores no earlier composition: none is in use.
      const edited = await saveTrainingPlan(deps, {
        planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: withSecondRest(75),
      });
      expect(edited).toEqual({
        status: "saved",
        planId,
        revision: 2,
        planVersionId: created.planVersionId,
      });
      expect(await client.trainingPlanVersion.count({ where: { planId } })).toBe(1);
      expect(
        await client.trainingSetPrescription.count({
          where: { trainingPlanVersionId: created.planVersionId },
        }),
      ).toBe(3);
      const afterEdit = await getTrainingPlanComposition(deps, {
        planVersionId: created.planVersionId,
      });
      expect(restsOf(afterEdit?.composition)).toEqual([45, 75, 120]);
      // The workout screen reads the per-exercise summary of the new composition.
      await expect(
        client.trainingExerciseDefinition.findFirstOrThrow({
          where: { trainingPlanVersionId: created.planVersionId },
          select: { sets: true, prescribedText: true, restSeconds: true, normalizedDose: true },
        }),
      ).resolves.toMatchObject({
        sets: 3,
        prescribedText: "8-12",
        restSeconds: 75,
        normalizedDose: { minimum: 8, maximum: 12, unit: "repetitions", scope: "total" },
      });

      expect(await snapshotOfScheduleAndActivation(client)).toEqual(before);
    }));

  it("keeps the prescription a recorded workout used and opens the current plan from its old address", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const deps = dependencies(client, fixture.workspace.id);
      const planId = randomUUID();
      const created = await saveTrainingPlan(deps, {
        planId,
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: strengthOnSand(),
      });
      if (created.status !== "saved") throw new Error(created.status);
      const session = await client.trainingSessionDefinition.findFirstOrThrow({
        where: { trainingPlanVersionId: created.planVersionId },
      });
      const item = await client.trainingExerciseDefinition.findFirstOrThrow({
        where: { trainingPlanVersionId: created.planVersionId },
      });
      const activity = await client.trainingDayActivity.create({
        data: {
          workspaceId: fixture.workspace.id,
          civilDate: fixture.date,
          type: "structured_training",
          source: "manual",
          name: "Força A",
          status: "completed",
          startedAt: new Date("2026-09-13T12:00:00Z"),
          completedAt: new Date("2026-09-13T12:45:00Z"),
          trainingPlanVersionId: created.planVersionId,
          sessionDefinitionId: session.id,
        },
      });
      await client.trainingActivityExerciseExecution.create({
        data: {
          workspaceId: fixture.workspace.id,
          activityId: activity.id,
          trainingPlanVersionId: created.planVersionId,
          sessionDefinitionId: session.id,
          exerciseDefinitionId: item.id,
          role: "main",
          completedAt: new Date(),
        },
      });

      const edited = await saveTrainingPlan(deps, {
        planId,
        expectedRevision: 1,
        idempotencyKey: randomUUID(),
        composition: withSecondRest(75),
      });
      expect(edited).toMatchObject({ status: "saved", revision: 2 });
      if (edited.status !== "saved") return;
      expect(edited.planVersionId).not.toBe(created.planVersionId);

      const recorded = await client.trainingSetPrescription.findMany({
        where: { trainingPlanVersionId: created.planVersionId },
        orderBy: { position: "asc" },
      });
      expect(recorded.map((set) => set.restSeconds)).toEqual([45, 90, 120]);
      const fromOldAddress = await getTrainingPlanComposition(deps, {
        planVersionId: created.planVersionId,
      });
      expect(fromOldAddress?.planVersionId).toBe(edited.planVersionId);
      expect(restsOf(fromOldAddress?.composition)).toEqual([45, 75, 120]);
      const listed = await new PrismaTrainingPlanCatalogRepository(client).listTrainingPlans(
        "local",
        fixture.workspace.id,
      );
      expect(
        listed.filter((version) => version.planId === planId).map((version) => version.current),
      ).toEqual([false, true]);
    }));

  it("leaves no partial plan when the third set fails", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const planId = randomUUID();
      const invalidThird = sets.map((set) =>
        set.id === "set-3" ? { ...set, restSeconds: -1 } : set,
      );

      // The repository is called directly so that the database, not validation, rejects the set.
      await expect(
        new PrismaTrainingPlanCompositionRepository(client).saveTrainingPlan({
          workspaceId: fixture.workspace.id,
          environment: "local",
          planId,
          expectedRevision: null,
          idempotencyKey: randomUUID(),
          composition: strengthOnSand(invalidThird),
        }),
      ).rejects.toThrow();

      expect(await client.trainingPlan.count({ where: { planId } })).toBe(0);
      expect(await client.trainingPlanVersion.count({ where: { planId } })).toBe(0);
      expect(await client.trainingPlanName.count({ where: { planId } })).toBe(0);
      expect(await client.trainingPlanSaveReceipt.count()).toBe(0);
      expect(await client.trainingSetPrescription.count()).toBe(0);
    }));

  it("lets one of two concurrent edits win and reports a conflict to the other", () =>
    withImportDatabase(async (client, { createConnection }) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const planId = randomUUID();
      await saveTrainingPlan(dependencies(client, fixture.workspace.id), {
        planId,
        expectedRevision: null,
        idempotencyKey: randomUUID(),
        composition: strengthOnSand(),
      });

      const results = await Promise.all(
        [60, 75].map((rest) =>
          saveTrainingPlan(dependencies(createConnection(), fixture.workspace.id), {
            planId,
            expectedRevision: 1,
            idempotencyKey: randomUUID(),
            composition: withSecondRest(rest),
          }),
        ),
      );

      const saved = results.filter((result) => result.status === "saved");
      expect(saved).toHaveLength(1);
      expect(results.find((result) => result.status !== "saved")).toEqual({
        status: "conflict",
        currentRevision: 2,
      });
      const winner = results.findIndex((result) => result.status === "saved");
      const current = await client.trainingPlan.findFirstOrThrow({ where: { planId } });
      const reopened = await getTrainingPlanComposition(
        dependencies(client, fixture.workspace.id),
        {
          planVersionId: current.currentVersionId,
        },
      );
      expect(restsOf(reopened?.composition)).toEqual([45, [60, 75][winner], 120]);
    }));

  it("refuses a reused key, the active plan, and a plan of another workspace", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const deps = dependencies(client, fixture.workspace.id);
      const planId = randomUUID();
      const idempotencyKey = randomUUID();
      const created = await saveTrainingPlan(deps, {
        planId,
        expectedRevision: null,
        idempotencyKey,
        composition: strengthOnSand(),
      });
      if (created.status !== "saved") throw new Error(created.status);

      await expect(
        saveTrainingPlan(deps, {
          planId,
          expectedRevision: 1,
          idempotencyKey,
          composition: withSecondRest(75),
        }),
      ).resolves.toEqual({ status: "key_reused" });
      await expect(
        saveTrainingPlan(deps, {
          planId,
          expectedRevision: null,
          idempotencyKey: randomUUID(),
          composition: strengthOnSand(),
        }),
      ).resolves.toEqual({ status: "conflict", currentRevision: 1 });

      const other = dependencies(client, fixture.anotherWorkspace.id);
      await expect(
        getTrainingPlanComposition(other, { planVersionId: created.planVersionId }),
      ).resolves.toBeNull();
      await expect(
        saveTrainingPlan(other, {
          planId,
          expectedRevision: 1,
          idempotencyKey: randomUUID(),
          composition: withSecondRest(75),
        }),
      ).resolves.toEqual({ status: "not_found" });
      const catalog = new PrismaTrainingPlanCatalogRepository(client);
      expect(
        (await catalog.listTrainingPlans("local", fixture.anotherWorkspace.id)).map(
          (version) => version.planId,
        ),
      ).not.toContain(planId);
      await expect(
        catalog.renameTrainingPlan({
          workspaceId: fixture.anotherWorkspace.id,
          planVersionId: created.planVersionId,
          name: "Outro",
        }),
      ).resolves.toEqual({ status: "not_found" });

      await expect(
        catalog.activateTrainingPlanVersion({
          workspaceId: fixture.workspace.id,
          environment: "local",
          planVersionId: created.planVersionId,
        }),
      ).resolves.toEqual({ status: "saved" });
      await expect(
        saveTrainingPlan(deps, {
          planId,
          expectedRevision: 1,
          idempotencyKey: randomUUID(),
          composition: withSecondRest(75),
        }),
      ).resolves.toEqual({ status: "active_plan" });
    }));

  it("edits an imported plan into a new composition and keeps the imported ones intact", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      const deps = dependencies(client, fixture.workspace.id);
      // Without an active plan, the imported plan shows its newest version.
      const opened = await getTrainingPlanComposition(deps, {
        planVersionId: fixture.trainingPlan.id,
      });
      expect(opened).toMatchObject({
        planId: "test_training",
        planVersionId: fixture.otherTrainingPlan.id,
        revision: 0,
      });
      const imported = await getTrainingPlanComposition(deps, {
        planVersionId: fixture.otherTrainingPlan.id,
      });
      expect(imported?.composition.workouts).toEqual([]);

      const edited = await saveTrainingPlan(deps, {
        planId: "test_training",
        expectedRevision: 0,
        idempotencyKey: randomUUID(),
        composition: { ...strengthOnSand(), name: "Plano importado" },
      });
      expect(edited).toMatchObject({ status: "saved", planId: "test_training", revision: 1 });
      if (edited.status !== "saved") return;
      expect(
        await client.trainingPlanVersion.count({
          where: { planId: "test_training", importBatchId: { not: null } },
        }),
      ).toBe(2);
      const plans = await listTrainingPlans({
        repository: new PrismaTrainingPlanCatalogRepository(client),
        environment: "local",
        resolveWorkspace: deps.resolveWorkspace,
      });
      expect(plans.filter((plan) => plan.planId === "test_training")).toEqual([
        expect.objectContaining({ id: edited.planVersionId, name: "Plano importado" }),
      ]);
      // An imported composition can still never be deleted.
      await expect(
        client.trainingExerciseDefinition.deleteMany({
          where: { trainingPlanVersionId: fixture.trainingPlan.id },
        }),
      ).rejects.toThrow();
    }));

  it("reads an imported exercise item as its sets, all with the same dose and rest", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((tx) => createDatabaseFixture(tx));
      await activateFixturePlan(client, fixture);
      const opened = await getTrainingPlanComposition(dependencies(client, fixture.workspace.id), {
        planVersionId: fixture.trainingPlan.id,
      });
      expect(opened).toMatchObject({ active: true, revision: 0 });
      const main = opened?.composition.workouts.find((workout) => workout.id === "test_main");
      expect(main?.preparationIds).toEqual(["test_preparation"]);
      expect(main?.exercises[0]?.sets).toEqual([
        {
          id: `${fixture.prescriptions[0]!.logicalId}:1`,
          kind: "work",
          targetMinimum: 4,
          targetMaximum: 6,
          loadKg: null,
          restSeconds: null,
        },
        {
          id: `${fixture.prescriptions[0]!.logicalId}:2`,
          kind: "work",
          targetMinimum: 4,
          targetMaximum: 6,
          loadKg: null,
          restSeconds: null,
        },
      ]);
      expect(opened?.composition.workouts.map((workout) => workout.id)).toEqual([
        "test_main",
        "test_preparation",
      ]);
    }));
});
