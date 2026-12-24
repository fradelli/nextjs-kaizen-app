import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ControlTrainingActivityCommand } from "@/features/training/application/training-mutation.types";
import { PrismaTrainingRepository } from "@/features/training/data/prisma-training-repository";
import { parseCivilDate } from "@/features/training/domain/training-day.rules";
import type { PrismaClient } from "@/generated/prisma/client";
import { activateTrainingPlan, createDatabaseFixture } from "./fixtures/database.fixture";
import { withImportDatabase } from "./fixtures/import-database.fixture";

const civilDate = parseCivilDate("2026-09-16");

function recordCommand(workspaceId: string, activityId: string): ControlTrainingActivityCommand {
  return {
    workspaceId,
    civilDate,
    activityId,
    action: "record_completed",
    intensity: null,
    energy: null,
    comment: "Soltei o quadril.",
    expectedRevision: 0,
  };
}

function createMobility(
  client: PrismaClient,
  workspaceId: string,
  session: { trainingPlanVersionId?: string; sessionDefinitionId?: string } = {},
) {
  return client.trainingDayActivity.create({
    data: {
      workspaceId,
      civilDate: new Date(`${civilDate}T00:00:00Z`),
      type: "mobility",
      source: "manual",
      name: "Mobilidade",
      plannedStartMinute: 540,
      plannedEndMinute: 570,
      ...session,
    },
  });
}

describe("completion of a mobility with PostgreSQL", () => {
  it("records a mobility without a session, without times, intensity, or energy", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction(createDatabaseFixture);
      const repository = new PrismaTrainingRepository(client);
      const activity = await createMobility(client, fixture.workspace.id);
      const command = recordCommand(fixture.workspace.id, activity.id);

      await expect(
        // The database refuses these values for a mobility, so they are not kept.
        repository.controlTrainingActivity({ ...command, intensity: "high", energy: "normal" }),
      ).resolves.toEqual({ status: "saved", revision: 1 });
      await expect(repository.controlTrainingActivity(command)).resolves.toMatchObject({
        status: "conflict",
      });
      const stored = await client.trainingDayActivity.findUniqueOrThrow({
        where: { id: activity.id },
      });
      expect(stored).toMatchObject({
        status: "completed",
        intensity: null,
        energy: null,
        comment: "Soltei o quadril.",
        startedAt: null,
        completedAt: null,
        actualStartMinute: null,
        actualEndMinute: null,
      });
      await expect(
        repository.controlTrainingActivity({
          ...command,
          action: "update_feedback",
          comment: "Corrigido.",
          expectedRevision: 1,
        }),
      ).resolves.toEqual({ status: "saved", revision: 2 });
    }));

  it("records a mobility without a session when no feedback is given", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction(createDatabaseFixture);
      const repository = new PrismaTrainingRepository(client);
      const activity = await createMobility(client, fixture.workspace.id);
      await expect(
        repository.controlTrainingActivity({
          ...recordCommand(fixture.workspace.id, activity.id),
          comment: null,
        }),
      ).resolves.toEqual({ status: "saved", revision: 1 });
    }));

  it("refuses the timer execution of a mobility without a session", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction(createDatabaseFixture);
      const activity = await createMobility(client, fixture.workspace.id);
      const startedAt = new Date(Date.now() - 600_000).toISOString();
      const endedAt = new Date(Date.now() - 300_000).toISOString();
      await expect(
        new PrismaTrainingRepository(client).controlTrainingActivity({
          ...recordCommand(fixture.workspace.id, activity.id),
          action: "complete",
          completionRequestedAt: endedAt,
          executionDraft: {
            version: 1,
            activityId: activity.id,
            civilDate,
            expectedRevision: 0,
            status: "paused",
            startedAt,
            intervals: [{ startedAt, endedAt }],
            exercises: {},
          },
        }),
      ).resolves.toEqual({
        status: "invalid",
        message: "Use o registro retrospectivo para esta atividade externa.",
      });
    }));

  it("refuses the record of a planned mobility with a session and stores nothing", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction((transaction) =>
        createDatabaseFixture(transaction, {
          schema_version: "2.0.0",
          entries: [
            "sunday",
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
            "saturday",
          ].map((day) => ({
            day,
            type: "mobility",
            session_id: "test_mobility",
            name: "Mobilidade guiada",
            start_time: "00:00",
            end_time: "00:30",
          })),
        }),
      );
      await client.trainingSessionDefinition.create({
        data: {
          workspaceId: fixture.workspace.id,
          trainingPlanVersionId: fixture.trainingPlan.id,
          sessionId: "test_mobility",
          name: "Mobilidade guiada",
          targetDurationMinutes: 30,
          assignmentRole: "main",
          compatiblePreparationSessionIds: [],
        },
      });
      await activateTrainingPlan(client, fixture.trainingPlan.id, new Date());
      const today = parseCivilDate(
        new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()),
      );
      const repository = new PrismaTrainingRepository(client);
      const day = await repository.findTrainingDay({
        workspaceId: fixture.workspace.id,
        civilDate: today,
      });
      const planned = day.activities[0]!;
      expect(planned).toMatchObject({ type: "mobility", session: { sessionId: "test_mobility" } });

      await expect(
        repository.controlTrainingActivity({
          ...recordCommand(fixture.workspace.id, planned.id),
          civilDate: today,
        }),
      ).resolves.toMatchObject({ status: "invalid" });
      expect(await client.trainingDayActivity.count()).toBe(0);
    }));

  it("refuses the untimed record of a stored mobility with a session, in the server and in the database", () =>
    withImportDatabase(async (client) => {
      const fixture = await client.$transaction(createDatabaseFixture);
      // Today this constraint refuses any stored mobility with a session. Without it, the test
      // reaches the rule of the server and the constraint of the completion times.
      await client.$executeRawUnsafe(
        'ALTER TABLE "training_day_activity" DROP CONSTRAINT "training_day_activity_definition_ck"',
      );
      const activity = await createMobility(client, fixture.workspace.id, {
        trainingPlanVersionId: fixture.trainingPlan.id,
        sessionDefinitionId: fixture.mainSession.id,
      });
      await expect(
        new PrismaTrainingRepository(client).controlTrainingActivity(
          recordCommand(fixture.workspace.id, activity.id),
        ),
      ).resolves.toEqual({
        status: "invalid",
        message:
          "Somente práticas esportivas, treinos específicos e mobilidades sem sessão aceitam registro retrospectivo.",
      });
      await expect(
        client.trainingDayActivity.update({
          where: { id: activity.id },
          data: { status: "completed" },
        }),
      ).rejects.toThrow("training_day_activity_timestamps_ck");
    }));
});
