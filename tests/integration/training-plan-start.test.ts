import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getTrainingPlan } from "@/features/training/application/get-training-plan";
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

const today = "2026-09-17" as CivilDate;
const activatedAt = new Date("2026-09-01T12:00:00Z");

async function activePlanFixture(client: PrismaClient, weeklySchedule?: Prisma.InputJsonValue) {
  const fixture = await client.$transaction((tx) => createDatabaseFixture(tx, weeklySchedule));
  await client.planActivation.create({
    data: {
      domain: "training",
      logicalEnvironment: "local",
      trainingPlanVersionId: fixture.trainingPlan.id,
      pointerImportBatchId: fixture.trainingPointer.id,
      activatedAt,
    },
  });
  const secondWarmup = await client.trainingSessionDefinition.create({
    data: {
      trainingPlanVersionId: fixture.trainingPlan.id,
      sessionId: "test_preparation_b",
      name: "Outra preparação",
      targetDurationMinutes: 5,
      assignmentRole: "preparation",
    },
  });
  return { ...fixture, secondWarmup };
}

function startCommand(
  fixture: Awaited<ReturnType<typeof activePlanFixture>>,
  overrides: Partial<Parameters<PrismaTrainingRepository["startTrainingWorkout"]>[0]> = {},
) {
  return {
    workspaceId: fixture.workspace.id,
    environment: "local" as const,
    civilDate: today,
    currentMinute: 10 * 60 + 8,
    sessionId: fixture.mainSession.sessionId,
    requestId: randomUUID(),
    ...overrides,
  };
}

function completed() {
  const now = new Date();
  return { status: "completed" as const, startedAt: now, completedAt: now };
}

function primaryActivities(client: PrismaClient, workspaceId: string) {
  return client.trainingDayActivity.findMany({
    where: {
      workspaceId,
      civilDate: new Date(`${today}T00:00:00Z`),
      role: "primary",
      deletedAt: null,
    },
  });
}

describe("plans and workout start with PostgreSQL", () => {
  it("lists each plan once through its active version and reads every version by ID", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingPlanCatalogRepository(client);
      const dependencies = {
        repository,
        environment: "local" as const,
        resolveWorkspace: () => ({ workspaceId: fixture.workspace.id }),
      };

      const plans = await listTrainingPlans(dependencies);
      expect(plans.map((plan) => [plan.version, plan.active, plan.workoutCount])).toEqual([
        ["1", true, 1],
      ]);

      const plan = await getTrainingPlan(dependencies, { planVersionId: fixture.trainingPlan.id });
      expect(plan).toMatchObject({
        id: fixture.trainingPlan.id,
        active: true,
        versions: [
          { id: fixture.otherTrainingPlan.id, version: "2", active: false },
          { id: fixture.trainingPlan.id, version: "1", active: true },
        ],
      });
      expect(plan?.sessions.map((session) => session.sessionId)).toEqual([
        "test_main",
        "test_preparation",
        "test_preparation_b",
      ]);
      await expect(
        getTrainingPlan(dependencies, { planVersionId: fixture.otherTrainingPlan.id }),
      ).resolves.toMatchObject({ active: false });
      await expect(
        getTrainingPlan(dependencies, { planVersionId: randomUUID() }),
      ).resolves.toBeNull();
    }));

  it("shows a renamed workout everywhere, finished workouts included, keeping the imported name", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const catalog = new PrismaTrainingPlanCatalogRepository(client);
      await repository.addTrainingActivity({
        workspaceId: fixture.workspace.id,
        environment: "local",
        civilDate: today,
        type: "structured_training",
        name: "Treino do plano",
        sport: null,
        sessionId: fixture.mainSession.sessionId,
        plannedStartTime: "18:00",
        plannedEndTime: "18:30",
      });
      const [recorded] = await primaryActivities(client, fixture.workspace.id);
      await client.trainingDayActivity.update({ where: { id: recorded!.id }, data: completed() });
      const rename = (sessionId: string, name: string) =>
        catalog.renameTrainingWorkout({
          workspaceId: fixture.workspace.id,
          planVersionId: fixture.trainingPlan.id,
          sessionId,
          name,
        });

      await expect(rename(fixture.mainSession.sessionId, "Treino A")).resolves.toEqual({
        status: "saved",
      });
      await expect(rename(fixture.mainSession.sessionId, "Treino A")).resolves.toEqual({
        status: "unchanged",
      });
      await expect(rename("test_preparation", "Aquecimento")).resolves.toEqual({
        status: "saved",
      });
      await expect(rename("unknown", "Treino B")).resolves.toEqual({ status: "not_found" });

      const day = await repository.findTrainingDay({
        workspaceId: fixture.workspace.id,
        civilDate: today,
        environment: "local",
      });
      expect(day.activities.map((activity) => [activity.name, activity.session?.name])).toEqual([
        ["Treino A", "Treino A"],
      ]);
      expect(
        day.activePlan?.sessions.find((session) => session.sessionId === "test_main")?.name,
      ).toBe("Treino A");
      expect(
        day.activePlan?.sessions.find((session) => session.sessionId === "test_preparation")?.name,
      ).toBe("Aquecimento");
      const sessionName = async (workspaceId: string) =>
        (
          await getTrainingPlan(
            {
              repository: catalog,
              environment: "local",
              resolveWorkspace: () => ({ workspaceId }),
            },
            { planVersionId: fixture.trainingPlan.id },
          )
        )?.sessions.find((session) => session.sessionId === "test_main")?.name;
      expect(await sessionName(fixture.workspace.id)).toBe("Treino A");
      expect(await sessionName(fixture.anotherWorkspace.id)).toBe("Sessão sintética");
      // The records keep the names they were saved with.
      expect((await primaryActivities(client, fixture.workspace.id))[0]!.name).toBe(recorded!.name);
      await expect(
        client.trainingSessionName.create({
          data: {
            workspaceId: fixture.workspace.id,
            planId: "other",
            sessionId: "test_main",
            name: " Treino",
          },
        }),
      ).rejects.toThrow();
    }));

  it("adds a workout to today at the nearest quarter hour with the chosen warm-up", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);

      const automatic = await repository.startTrainingWorkout(startCommand(fixture));
      expect(automatic).toMatchObject({ status: "started", civilDate: today, created: true });
      const added = await client.trainingDayActivity.findUniqueOrThrow({
        where: { id: automatic.status === "started" ? automatic.activityId : "" },
      });
      expect(added).toMatchObject({
        type: "structured_training",
        source: "manual",
        name: fixture.mainSession.name,
        plannedStartMinute: 10 * 60 + 15,
        plannedEndMinute: 10 * 60 + 45,
        sessionDefinitionId: fixture.mainSession.id,
        preparationSessionDefinitionId: fixture.preparationSession.id,
      });

      // Finish it so the next starts add new occurrences instead of opening this one.
      await client.trainingDayActivity.update({
        where: { id: added.id },
        data: completed(),
      });
      const chosen = await repository.startTrainingWorkout(
        startCommand(fixture, {
          currentMinute: 10 * 60 + 7,
          preparationSessionId: fixture.secondWarmup.sessionId,
        }),
      );
      expect(chosen).toMatchObject({ status: "started", created: true });
      await expect(
        client.trainingDayActivity.findUniqueOrThrow({
          where: { id: chosen.status === "started" ? chosen.activityId : "" },
        }),
      ).resolves.toMatchObject({
        plannedStartMinute: 10 * 60,
        preparationSessionDefinitionId: fixture.secondWarmup.id,
      });
      await client.trainingDayActivity.updateMany({
        where: { workspaceId: fixture.workspace.id },
        data: completed(),
      });
      const none = await repository.startTrainingWorkout(
        startCommand(fixture, { currentMinute: 23 * 60 + 53, preparationSessionId: null }),
      );
      await expect(
        client.trainingDayActivity.findUniqueOrThrow({
          where: { id: none.status === "started" ? none.activityId : "" },
        }),
      ).resolves.toMatchObject({
        civilDate: new Date(`${today}T00:00:00Z`),
        plannedStartMinute: 23 * 60 + 30,
        plannedEndMinute: 23 * 60 + 45,
        preparationSessionDefinitionId: null,
      });
    }));

  it("opens the workout already scheduled today and adds nothing", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      await repository.addTrainingActivity({
        workspaceId: fixture.workspace.id,
        environment: "local",
        civilDate: today,
        type: "structured_training",
        name: "Treino do plano",
        sport: null,
        sessionId: fixture.mainSession.sessionId,
        plannedStartTime: "18:00",
        plannedEndTime: "18:30",
      });
      const [scheduled] = await primaryActivities(client, fixture.workspace.id);

      await expect(repository.startTrainingWorkout(startCommand(fixture))).resolves.toEqual({
        status: "started",
        activityId: scheduled!.id,
        civilDate: today,
        created: false,
      });
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(1);
    }));

  it("opens a workout projected from the weekly schedule without adding another", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client, {
        schema_version: "2.0.0",
        entries: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map(
          (day) => ({
            day,
            type: "structured_training",
            session_id: "test_main",
            start_time: "07:00",
            end_time: null,
          }),
        ),
      });
      const repository = new PrismaTrainingRepository(client);

      const result = await repository.startTrainingWorkout(startCommand(fixture));
      expect(result).toMatchObject({ status: "started", created: false });
      const day = await repository.findTrainingDay({
        workspaceId: fixture.workspace.id,
        civilDate: today,
        environment: "local",
      });
      expect(day.activities.map((activity) => activity.id)).toEqual([
        result.status === "started" ? result.activityId : "",
      ]);
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(0);
    }));

  it("repeats the same request without adding a second workout", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const command = startCommand(fixture);

      const first = await repository.startTrainingWorkout(command);
      // The workout is finished before the retry arrives: the request ID still finds it.
      await client.trainingDayActivity.updateMany({
        where: { workspaceId: fixture.workspace.id },
        data: completed(),
      });
      const retry = await repository.startTrainingWorkout(command);
      const concurrent = await Promise.all([
        repository.startTrainingWorkout(startCommand(fixture, { requestId: randomUUID() })),
        repository.startTrainingWorkout(command),
      ]);

      expect(first).toMatchObject({ status: "started", created: true });
      expect(retry).toEqual({ ...first, created: false });
      expect(concurrent[1]).toEqual({ ...first, created: false });
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(2);
    }));

  it("rejects a warm-up or an unknown session as the workout to start", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);

      for (const sessionId of [fixture.preparationSession.sessionId, "missing"])
        await expect(
          repository.startTrainingWorkout(startCommand(fixture, { sessionId })),
        ).resolves.toMatchObject({ status: "invalid", field: "sessionId" });
      await expect(
        repository.startTrainingWorkout(
          startCommand(fixture, { preparationSessionId: fixture.mainSession.sessionId }),
        ),
      ).resolves.toMatchObject({ status: "invalid", field: "preparationSessionId" });
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(0);
    }));
});
