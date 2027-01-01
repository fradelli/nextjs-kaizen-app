import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { SaveTrainingActivityExerciseCommand } from "@/features/training/application/training-mutation.types";
import { ensureScheduledTrainingDay } from "@/features/training/data/ensure-scheduled-training-day";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import type { PrismaClient } from "@/generated/prisma/client";
import { activateTrainingPlan, createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

const civilDate = "2026-09-13" as CivilDate;

async function setupCompletedWorkout(client: PrismaClient) {
  const fixture = await client.$transaction((transaction) => createDatabaseFixture(transaction));
  const activity = await client.trainingDayActivity.create({
    data: {
      workspaceId: fixture.workspace.id,
      civilDate: fixture.date,
      type: "structured_training",
      name: "Treino concluído",
      status: "completed",
      intensity: "high",
      energy: "energized",
      startedAt: new Date("2026-09-13T12:00:00Z"),
      completedAt: new Date("2026-09-13T12:30:00Z"),
      actualStartMinute: 540,
      actualEndMinute: 570,
      trainingPlanVersionId: fixture.trainingPlan.id,
      sessionDefinitionId: fixture.mainSession.id,
      preparationSessionDefinitionId: fixture.preparationSession.id,
    },
  });
  const warmup: SaveTrainingActivityExerciseCommand = {
    workspaceId: fixture.workspace.id,
    civilDate,
    activityId: activity.id,
    sessionId: "test_preparation",
    exerciseId: "test_total",
    role: "preparation",
    completed: true,
    comment: null,
    expectedRevision: null,
    sets: [],
  };
  const set = {
    kind: "work" as const,
    confirmed: true,
    value: 5,
    leftValue: null,
    rightValue: null,
    directionValues: null,
    loadKg: "10",
  };
  const exercise: SaveTrainingActivityExerciseCommand = {
    ...warmup,
    sessionId: "test_main",
    role: "main",
    sets: [
      { ...set, setNumber: 1 },
      { ...set, setNumber: 2 },
    ],
  };
  return { fixture, warmup, exercise };
}

describe("corrections of a completed workout with PostgreSQL", () => {
  it("marks the warm-up as done and as not done", () =>
    withImportDatabase(async (client) => {
      const { fixture, warmup } = await setupCompletedWorkout(client);
      const repository = new PrismaTrainingRepository(client);
      const readStatus = async () => {
        const day = await repository.findTrainingDay({
          workspaceId: fixture.workspace.id,
          civilDate,
        });
        return day.activities[0]!.exerciseExecutions[0]!.itemStatus;
      };

      await expect(repository.saveTrainingActivityExercise(warmup)).resolves.toEqual({
        status: "saved",
        revision: 0,
      });
      await expect(readStatus()).resolves.toBe("completed");
      await expect(
        repository.saveTrainingActivityExercise({
          ...warmup,
          completed: false,
          expectedRevision: 0,
        }),
      ).resolves.toEqual({ status: "saved", revision: 1 });
      await expect(readStatus()).resolves.toBe("pending");
    }));

  it("refuses sets in the warm-up and an exercise without its sets", () =>
    withImportDatabase(async (client) => {
      const { warmup, exercise } = await setupCompletedWorkout(client);
      const repository = new PrismaTrainingRepository(client);

      await expect(
        repository.saveTrainingActivityExercise({ ...warmup, sets: exercise.sets }),
      ).resolves.toMatchObject({ status: "invalid", field: "sets" });
      await expect(
        repository.saveTrainingActivityExercise({ ...exercise, sets: [] }),
      ).resolves.toMatchObject({ status: "invalid", field: "sets" });
      expect(await client.trainingActivityExerciseExecution.count()).toBe(0);
    }));

  it("keeps, changes, adds, and clears the time of a distance-and-time set", () =>
    withImportDatabase(async (client) => {
      const { fixture, exercise } = await setupCompletedWorkout(client);
      const base = await client.exerciseDefinition.findFirstOrThrow({
        where: { exerciseId: "test_total" },
      });
      const dose = {
        source_text: "400 m",
        minimum: 400,
        maximum: 400,
        unit: "distance_time",
        scope: "total",
        qualifier: null,
      };
      const definition = await client.exerciseDefinition.create({
        data: {
          exerciseId: "test_run",
          libraryImportBatchId: base.libraryImportBatchId,
          metadataImportBatchId: base.metadataImportBatchId,
          namePt: "Corrida sintética",
          definition: { how_to: ["Corra."], cues: ["Respire."], risks: null },
          measurementType: "distance_time",
          loadApplicable: false,
          normalizationRule: { prescriptions: [dose] },
        },
      });
      await client.trainingExerciseDefinition.create({
        data: {
          workspaceId: fixture.workspace.id,
          trainingPlanVersionId: fixture.trainingPlan.id,
          sessionDefinitionId: fixture.mainSession.id,
          exerciseDefinitionId: definition.id,
          ordinal: 9,
          sets: 2,
          prescribedText: dose.source_text,
          normalizedDose: dose,
        },
      });
      const repository = new PrismaTrainingRepository(client);
      const set = { ...exercise.sets[0]!, value: 400, loadKg: null };
      const run = { ...exercise, exerciseId: "test_run" };
      const save = (expectedRevision: number | null, sets: typeof run.sets) =>
        repository.saveTrainingActivityExercise({ ...run, expectedRevision, sets });
      const readSets = () =>
        client.trainingActivitySetExecution.findMany({
          orderBy: { setNumber: "asc" },
          select: { setNumber: true, durationSeconds: true, confirmed: true },
        });

      await expect(
        save(null, [
          { ...set, setNumber: 1, durationSeconds: 90 },
          { ...set, setNumber: 2, durationSeconds: 95 },
        ]),
      ).resolves.toEqual({ status: "saved", revision: 0 });
      // One time changes, one stays, and one comes with a new set.
      await expect(
        save(0, [
          { ...set, setNumber: 1, durationSeconds: 120 },
          { ...set, setNumber: 2, durationSeconds: 95 },
          { ...set, setNumber: 3, durationSeconds: 100 },
        ]),
      ).resolves.toEqual({ status: "saved", revision: 1 });
      await expect(readSets()).resolves.toEqual([
        { setNumber: 1, durationSeconds: 120, confirmed: true },
        { setNumber: 2, durationSeconds: 95, confirmed: true },
        { setNumber: 3, durationSeconds: 100, confirmed: true },
      ]);

      for (const durationSeconds of [0, 1.5, 86401])
        await expect(
          save(1, [
            { ...set, setNumber: 1, confirmed: false, durationSeconds },
            { ...set, setNumber: 2, durationSeconds: 95 },
          ]),
        ).resolves.toMatchObject({ status: "invalid", field: "sets" });
      await expect(
        repository.saveTrainingActivityExercise({
          ...exercise,
          sets: exercise.sets.map((item) => ({ ...item, durationSeconds: 60 })),
        }),
      ).resolves.toMatchObject({ status: "invalid", field: "sets" });

      await expect(
        save(1, [
          { ...set, setNumber: 1, confirmed: false, durationSeconds: null },
          { ...set, setNumber: 2, durationSeconds: 95 },
          { ...set, setNumber: 3, durationSeconds: 100 },
        ]),
      ).resolves.toEqual({ status: "saved", revision: 2 });
      expect((await readSets())[0]).toEqual({
        setNumber: 1,
        durationSeconds: null,
        confirmed: false,
      });
    }));

  it("keeps one of two simultaneous corrections and reports a conflict for the other", () =>
    withImportDatabase(async (client, { createConnection }) => {
      const { exercise } = await setupCompletedWorkout(client);
      const first = new PrismaTrainingRepository(client);
      const second = new PrismaTrainingRepository(createConnection());
      await first.saveTrainingActivityExercise(exercise);
      // Open the second connection first, so both corrections really overlap.
      await expect(second.saveTrainingActivityExercise(exercise)).resolves.toMatchObject({
        status: "conflict",
      });

      for (let revision = 0; revision < 5; revision += 1) {
        const outcomes = await Promise.all(
          [first, second].map((repository, index) =>
            repository.saveTrainingActivityExercise({
              ...exercise,
              comment: `Correction ${index}`,
              expectedRevision: revision,
            }),
          ),
        );
        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(["conflict", "saved"]);
        const winner = outcomes.findIndex((outcome) => outcome.status === "saved");
        await expect(
          client.trainingActivityExerciseExecution.findFirstOrThrow(),
        ).resolves.toMatchObject({ comment: `Correction ${winner}`, revision: revision + 1 });
      }
    }));
});

describe("sport activity at midnight with PostgreSQL", () => {
  it("is created without a warm-up, and moving to and from midnight removes and restores it", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((transaction) =>
        createDatabaseFixture(transaction),
      );
      const repository = new PrismaTrainingRepository(client);
      const command = {
        workspaceId: fixture.workspace.id,
        civilDate,
        type: "sport_practice" as const,
        name: "Jogo",
        sport: "Futevôlei",
        sessionId: null,
        plannedStartTime: "00:00",
        plannedEndTime: "01:00",
      };
      const countWarmups = () =>
        client.trainingDayActivity.count({ where: { role: "preparation", deletedAt: null } });

      await expect(repository.addTrainingActivity(command)).resolves.toMatchObject({
        status: "saved",
      });
      expect(await countWarmups()).toBe(0);

      await repository.addTrainingActivity({
        ...command,
        name: "Jogo da noite",
        plannedStartTime: "18:00",
        plannedEndTime: "19:00",
      });
      expect(await countWarmups()).toBe(1);
      const evening = await client.trainingDayActivity.findFirstOrThrow({
        where: { name: "Jogo da noite" },
      });
      await expect(
        repository.updateTrainingActivity({
          ...command,
          name: "Jogo da noite",
          activityId: evening.id,
          expectedRevision: 0,
          preparationSessionId: "keep",
        }),
      ).resolves.toEqual({ status: "saved", revision: 1 });
      expect(await countWarmups()).toBe(0);

      await expect(
        repository.updateTrainingActivity({
          ...command,
          name: "Jogo da noite",
          plannedStartTime: "18:00",
          plannedEndTime: "19:00",
          activityId: evening.id,
          expectedRevision: 1,
          preparationSessionId: "keep",
        }),
      ).resolves.toEqual({ status: "saved", revision: 2 });
      await expect(
        client.trainingDayActivity.findFirstOrThrow({
          where: { parentActivityId: evening.id, deletedAt: null },
        }),
      ).resolves.toMatchObject({ plannedStartMinute: 1070, plannedEndMinute: 1080 });
    }));

  it.each([
    { time: "00:00", warmups: [] },
    { time: "16:00", warmups: [{ plannedStartMinute: 945, plannedEndMinute: 960 }] },
    { time: null, warmups: [{ plannedStartMinute: null, plannedEndMinute: null }] },
  ])("projects a legacy game at $time with the warm-up that fits", ({ time, warmups }) =>
    withImportDatabase(async (client) => {
      const games = [{ day: "saturday", time, session: "game" }];
      const fixture = await client.$transaction((transaction) =>
        createDatabaseFixture(transaction, {
          weekend_game: { enabled: true, day: "saturday", start_time: null },
          planning_defaults: { footvolley_duration_minutes: 90 },
          models: { saturday_game: games, sunday_game: games },
        }),
      );
      await activateTrainingPlan(client, fixture.trainingPlan.id);
      await ensureScheduledTrainingDay(
        client,
        {
          workspaceId: fixture.workspace.id,
          civilDate: "2026-09-26" as CivilDate,
        },
        new Date("2026-09-22T12:00:00Z"),
      );
      const activities = await client.trainingDayActivity.findMany({
        where: { workspaceId: fixture.workspace.id, civilDate: new Date("2026-09-26") },
        select: { role: true, plannedStartMinute: true, plannedEndMinute: true },
      });
      expect(activities.filter((activity) => activity.role === "primary")).toHaveLength(1);
      expect(activities.filter((activity) => activity.role === "preparation")).toEqual(
        warmups.map((warmup) => ({ role: "preparation", ...warmup })),
      );
    }),
  );
});
