import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getTrainingPlan } from "@/features/training/application/get-training-plan";
import { startTrainingWorkout } from "@/features/training/application/start-training-workout";
import { listTrainingPlans } from "@/features/training/application/list-training-plans";
import { PrismaTrainingPlanCatalogRepository } from "@/features/training/data/prisma-training-plan-catalog-repository";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { activateTrainingPlan, createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

const today = "2026-09-17" as CivilDate;
const activatedAt = new Date("2026-09-01T12:00:00Z");

async function activePlanFixture(client: PrismaClient, weeklySchedule?: Prisma.InputJsonValue) {
  const fixture = await client.$transaction((tx) => createDatabaseFixture(tx, weeklySchedule));
  await activateTrainingPlan(client, fixture.trainingPlan.id, activatedAt);
  const secondWarmup = await client.trainingSessionDefinition.create({
    data: {
      workspaceId: fixture.workspace.id,
      trainingPlanVersionId: fixture.trainingPlan.id,
      sessionId: "test_preparation_b",
      name: "Outra preparação",
      targetDurationMinutes: 5,
      assignmentRole: "preparation",
    },
  });
  return { ...fixture, secondWarmup };
}

/** Without a revision, the start accepts the program as it is. */
function startCommand(
  fixture: Awaited<ReturnType<typeof activePlanFixture>>,
  overrides: Partial<Parameters<PrismaTrainingRepository["startTrainingWorkout"]>[0]> = {},
) {
  return {
    workspaceId: fixture.workspace.id,
    activityId: randomUUID(),
    civilDate: today,
    sessionId: fixture.mainSession.sessionId,
    planRevision: null,
    startedAt: `${today}T13:08:00.000Z`,
    startedOn: { civilDate: today, minute: 10 * 60 + 8 },
    ...overrides,
  };
}

const currentRun = (client: PrismaClient, workspaceId: string) =>
  client.workoutRun.findUnique({ where: { workspaceId } });

const startedId = (
  result: Awaited<ReturnType<PrismaTrainingRepository["startTrainingWorkout"]>>,
) => (result.status === "started" ? result.activityId : "");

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
        civilDate: today,
        type: "structured_training",
        name: "Treino do programa",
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
              resolveWorkspace: () => ({ workspaceId }),
            },
            { planVersionId: fixture.trainingPlan.id },
          )
        )?.sessions.find((session) => session.sessionId === "test_main")?.name;
      expect(await sessionName(fixture.workspace.id)).toBe("Treino A");
      // The plan belongs to the first workspace, so the other one cannot open it.
      expect(await sessionName(fixture.anotherWorkspace.id)).toBeUndefined();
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

  it("adds a workout to today at the nearest quarter hour with its linked warm-up", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);

      const first = await repository.startTrainingWorkout(startCommand(fixture));
      expect(first).toMatchObject({ status: "started", civilDate: today, run: { revision: 0 } });
      const added = await client.trainingDayActivity.findUniqueOrThrow({
        where: { id: first.status === "started" ? first.activityId : "" },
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
      await client.workoutRun.deleteMany();
      const late = await repository.startTrainingWorkout(
        startCommand(fixture, { startedOn: { civilDate: today, minute: 23 * 60 + 53 } }),
      );
      await expect(
        client.trainingDayActivity.findUniqueOrThrow({
          where: { id: late.status === "started" ? late.activityId : "" },
        }),
      ).resolves.toMatchObject({
        civilDate: new Date(`${today}T00:00:00Z`),
        plannedStartMinute: 23 * 60 + 30,
        plannedEndMinute: 23 * 60 + 45,
        preparationSessionDefinitionId: fixture.preparationSession.id,
      });
    }));

  it("opens the workout already scheduled today and adds nothing", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      await repository.addTrainingActivity({
        workspaceId: fixture.workspace.id,
        civilDate: today,
        type: "structured_training",
        name: "Treino do programa",
        sport: null,
        sessionId: fixture.mainSession.sessionId,
        plannedStartTime: "18:00",
        plannedEndTime: "18:30",
      });
      const [scheduled] = await primaryActivities(client, fixture.workspace.id);

      await expect(repository.startTrainingWorkout(startCommand(fixture))).resolves.toMatchObject({
        status: "started",
        activityId: scheduled!.id,
        civilDate: today,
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
      expect(result).toMatchObject({ status: "started" });
      const day = await repository.findTrainingDay({
        workspaceId: fixture.workspace.id,
        civilDate: today,
      });
      expect(day.activities.map((activity) => activity.id)).toEqual([
        result.status === "started" ? result.activityId : "",
      ]);
      // The run needs the row of the projected workout, and only that one is added.
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(1);
    }));

  it("repeats the same start without another workout and with the original time", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const command = startCommand(fixture);

      const answers = await Promise.all([
        repository.startTrainingWorkout(command),
        repository.startTrainingWorkout(command),
      ]);
      const retry = await repository.startTrainingWorkout(command);

      expect(retry).toMatchObject({ status: "started", activityId: command.activityId });
      expect(answers).toEqual([retry, retry]);
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(1);
      expect(await currentRun(client, fixture.workspace.id)).toMatchObject({
        activityId: command.activityId,
        startedAt: new Date(command.startedAt),
        intervals: [{ startedAt: command.startedAt, endedAt: null }],
      });

      // Finished before a late copy of the request arrives.
      await client.workoutRun.deleteMany();
      await client.trainingDayActivity.updateMany({
        where: { workspaceId: fixture.workspace.id },
        data: completed(),
      });
      await expect(repository.startTrainingWorkout(command)).resolves.toMatchObject({
        status: "invalid",
      });
      expect(await currentRun(client, fixture.workspace.id)).toBeNull();
    }));

  it("adds nothing when another workout is running", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const first = startedId(await repository.startTrainingWorkout(startCommand(fixture)));
      // On another day, so the start does not find the running workout itself.
      const nextDay = "2026-09-18" as CivilDate;
      const refused = await repository.startTrainingWorkout(
        startCommand(fixture, {
          civilDate: nextDay,
          startedOn: { civilDate: nextDay, minute: 600 },
        }),
      );
      expect(refused).toMatchObject({
        status: "locked",
        resumeHref: expect.stringContaining(first),
      });
      expect(
        await client.trainingDayActivity.count({ where: { workspaceId: fixture.workspace.id } }),
      ).toBe(1);
      expect((await currentRun(client, fixture.workspace.id))!.activityId).toBe(first);
    }));

  it("refuses a start from another revision of the program and adds nothing", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const { planId } = fixture.trainingPlan;
      const where = { workspaceId_planId: { workspaceId: fixture.workspace.id, planId } };
      await client.trainingPlan.upsert({
        where,
        create: {
          id: randomUUID(),
          workspaceId: fixture.workspace.id,
          planId,
          currentVersionId: fixture.trainingPlan.id,
          revision: 4,
        },
        update: { revision: 4 },
      });
      const command = startCommand(fixture, { planRevision: 3 });
      await expect(repository.startTrainingWorkout(command)).resolves.toEqual({
        status: "changed",
      });
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(0);
      expect(await currentRun(client, fixture.workspace.id)).toBeNull();
      // The person then accepts the program as it is.
      await expect(
        repository.startTrainingWorkout({ ...command, planRevision: null }),
      ).resolves.toMatchObject({ status: "started", activityId: command.activityId });
    }));

  it("keeps the day and the time of a start confirmed after midnight", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);
      const result = await startTrainingWorkout(
        {
          repository,
          resolveWorkspace: () => ({ workspaceId: fixture.workspace.id }),
          // 00:20 of the next day in São Paulo.
          now: () => new Date("2026-09-18T03:20:00.000Z"),
        },
        {
          activityId: randomUUID(),
          civilDate: today,
          sessionId: fixture.mainSession.sessionId,
          planRevision: null,
          startedAt: "2026-09-18T02:50:00.000Z",
        },
      );
      expect(result).toMatchObject({ status: "started", civilDate: today });
      expect(await currentRun(client, fixture.workspace.id)).toMatchObject({
        civilDate: today,
        startedAt: new Date("2026-09-18T02:50:00.000Z"),
      });
    }));

  it("rejects a warm-up or an unknown session as the workout to start", () =>
    withImportDatabase(async (client) => {
      const fixture = await activePlanFixture(client);
      const repository = new PrismaTrainingRepository(client);

      for (const sessionId of [fixture.preparationSession.sessionId, "missing"])
        await expect(
          repository.startTrainingWorkout(startCommand(fixture, { sessionId })),
        ).resolves.toMatchObject({ status: "invalid", field: "sessionId" });
      expect(await primaryActivities(client, fixture.workspace.id)).toHaveLength(0);
    }));
});
