import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readScheduleRange } from "@/features/schedule/data/read-schedule-range";
import { isTimed, validateReservation } from "@/features/schedule/ui/schedule-intent";
import { intentCommand } from "@/features/schedule/ui/schedule-intent-command";
import { instantMinute } from "@/features/schedule/ui/schedule-minutes";
import type { PrismaClient } from "@/generated/prisma/client";
import { withAgendaDatabase } from "./fixtures/agenda-database.fixture";
import { saved, setupSchedule } from "./fixtures/schedule-workspace.fixture";

type Schedule = Awaited<ReturnType<typeof setupSchedule>>;

/** Two reservations of the same task in the block, from 09:00 and from 10:00. */
async function setupReservations(db: PrismaClient) {
  const schedule = await setupSchedule(db);
  const reserve = async (startsAt: string) =>
    saved(
      await schedule.repo.execute({
        operationId: randomUUID(),
        kind: "reserve",
        todoId: schedule.task.id,
        expectedRevision: 0,
        parentActivityId: schedule.parent.id,
        expectedParentRevision: (await activity(db, schedule.parent.id)).revision,
        startsAt,
      }),
    ).id;
  const first = await reserve("2026-11-17T12:00:00Z");
  const second = await reserve("2026-11-17T13:00:00Z");
  return { ...schedule, first, second };
}

const activity = (db: PrismaClient, id: string) =>
  db.agendaActivity.findUniqueOrThrow({ where: { id } });
const reservation = (db: PrismaClient, id: string) =>
  db.todoReservation.findUniqueOrThrow({ where: { id } });

async function place(
  db: PrismaClient,
  id: string,
  startsAt: string,
  endsAt: string,
  parentId: string | null,
) {
  return {
    operationId: randomUUID(),
    kind: "place_reservation" as const,
    reservationId: id,
    expectedRevision: (await reservation(db, id)).revision,
    startsAt,
    endsAt,
    parent: parentId
      ? { activityId: parentId, expectedRevision: (await activity(db, parentId)).revision }
      : null,
  };
}

const run = ({ repo }: Schedule, command: Awaited<ReturnType<typeof place>>) =>
  repo.execute(command);

describe("one reservation", () => {
  it("moves and resizes one reservation by identity, keeping its task, block, and siblings", () =>
    withAgendaDatabase(async (db) => {
      const schedule = await setupReservations(db);
      const { repo, workspaceId, parent, task, first, second } = schedule;
      saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "complete",
          todoId: task.id,
          expectedRevision: 0,
          completed: true,
        }),
      );
      const before = {
        block: await activity(db, parent.id),
        sibling: await reservation(db, second),
        todo: await db.todo.findUniqueOrThrow({ where: { id: task.id } }),
        held: await reservation(db, first),
      };
      // The command comes from the same intent as the gesture and the editor.
      const range = await readScheduleRange(
        db,
        workspaceId,
        new Date("2026-11-17T00:00:00Z"),
        new Date("2026-11-18T00:00:00Z"),
      );
      const block = range.activities.filter(isTimed).find((row) => row.id === parent.id);
      const intent = validateReservation(
        {
          kind: "reservation",
          reservation: range.reservations.find((row) => row.id === first)!,
          parent: block,
          start: instantMinute("2026-11-17T13:30:00Z"),
          end: instantMinute("2026-11-17T14:15:00Z"),
        },
        range,
      );
      expect(intent.error).toBeUndefined();
      const command = { ...intentCommand(intent), operationId: randomUUID() };
      const result = saved(await repo.execute(command));
      expect(result).toMatchObject({ id: first, affectedDates: ["2026-11-17"] });

      expect(await reservation(db, first)).toMatchObject({
        id: first,
        todoId: task.id,
        placementVersionId: before.held.placementVersionId,
        parentActivityId: parent.id,
        colorKey: before.held.colorKey,
        startsAt: new Date("2026-11-17T13:30:00Z"),
        endsAt: new Date("2026-11-17T14:15:00Z"),
        revision: before.held.revision + 1,
      });
      const block1 = await activity(db, parent.id);
      expect(block1).toMatchObject({
        startsAt: before.block.startsAt,
        endsAt: before.block.endsAt,
        revision: before.block.revision + 1,
      });
      expect(await reservation(db, second)).toEqual(before.sibling);
      // The checkbox belongs to the task, which the edit does not touch.
      expect(await db.todo.findUniqueOrThrow({ where: { id: task.id } })).toEqual(before.todo);
      const history = () => db.todoReservationRevision.count({ where: { entityId: first } });
      expect(await history()).toBe(2);

      // A retry after a lost response returns the first result and changes nothing.
      expect(await repo.execute(command)).toEqual(result);
      expect((await reservation(db, first)).revision).toBe(before.held.revision + 1);
      expect((await activity(db, parent.id)).revision).toBe(block1.revision);
      expect(await history()).toBe(2);
    }));

  it("refuses occupied time, a time outside the block, a nested block, and stale revisions", () =>
    withAgendaDatabase(async (db) => {
      const schedule = await setupReservations(db);
      const { repo, parent, first } = schedule;
      const daily = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "create_activity",
          title: "Daily",
          startsAt: "2026-11-17T14:00:00Z",
          endsAt: "2026-11-17T14:30:00Z",
        }),
      ).id;
      saved(await repo.execute({ ...(await placeActivity(db, daily, parent.id)) }));
      const before = await reservation(db, first);
      const blockBefore = await activity(db, parent.id);

      const occupied = await place(
        db,
        first,
        "2026-11-17T13:15:00Z",
        "2026-11-17T13:45:00Z",
        parent.id,
      );
      expect(await run(schedule, occupied)).toEqual({ status: "invalid", code: "occupied" });
      const byActivity = await place(
        db,
        first,
        "2026-11-17T14:15:00Z",
        "2026-11-17T14:45:00Z",
        parent.id,
      );
      expect(await run(schedule, byActivity)).toEqual({ status: "invalid", code: "occupied" });
      const outside = await place(
        db,
        first,
        "2026-11-17T14:45:00Z",
        "2026-11-17T15:15:00Z",
        parent.id,
      );
      expect(await run(schedule, outside)).toEqual({
        status: "invalid",
        code: "outside_parent",
      });
      const nested = await place(db, first, "2026-11-17T14:00:00Z", "2026-11-17T14:15:00Z", daily);
      expect(await run(schedule, nested)).toEqual({
        status: "invalid",
        code: "nested_move_requires_review",
      });
      const offStep = await place(db, first, "2026-11-17T12:10:00Z", "2026-11-17T12:40:00Z", null);
      expect(await run(schedule, offStep)).toEqual({
        status: "invalid",
        code: "invalid_interval",
      });

      const free = await place(
        db,
        first,
        "2026-11-17T12:30:00Z",
        "2026-11-17T13:00:00Z",
        parent.id,
      );
      expect(await run(schedule, { ...free, expectedRevision: free.expectedRevision + 1 })).toEqual(
        { status: "conflict", code: "revision_changed" },
      );
      expect(
        await run(schedule, {
          ...free,
          parent: { activityId: parent.id, expectedRevision: blockBefore.revision - 1 },
        }),
      ).toEqual({ status: "conflict", code: "revision_changed" });

      expect(await reservation(db, first)).toEqual(before);
      expect(await activity(db, parent.id)).toEqual(blockBefore);
      saved(await run(schedule, free));
    }));

  it("enters another block with its color, and leaves every block with the color of its list", () =>
    withAgendaDatabase(async (db) => {
      const schedule = await setupReservations(db);
      const { repo, parent, first } = schedule;
      const tag = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "create_tag",
          name: "Estudo",
          colorKey: "green",
        }),
      ).id;
      const study = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "create_activity",
          title: "Estudo",
          startsAt: "2026-11-18T12:00:00Z",
          endsAt: "2026-11-18T15:00:00Z",
          tagId: tag,
        }),
      ).id;
      const revisions = async () => ({
        work: (await activity(db, parent.id)).revision,
        study: (await activity(db, study)).revision,
      });
      const start = await revisions();

      const into = await place(db, first, "2026-11-18T13:00:00Z", "2026-11-18T13:30:00Z", study);
      expect(saved(await repo.execute(into)).affectedDates).toEqual(["2026-11-17", "2026-11-18"]);
      expect(await reservation(db, first)).toMatchObject({
        parentActivityId: study,
        colorKey: "green",
      });
      expect(await revisions()).toEqual({ work: start.work + 1, study: start.study + 1 });

      const alone = await place(db, first, "2026-11-18T20:00:00Z", "2026-11-18T20:45:00Z", null);
      saved(await repo.execute(alone));
      expect(await reservation(db, first)).toMatchObject({
        parentActivityId: null,
        colorKey: "purple",
        endsAt: new Date("2026-11-18T20:45:00Z"),
      });
      expect(await revisions()).toEqual({ work: start.work + 1, study: start.study + 2 });
    }));

  it("lets only one of two concurrent edits take the same free time", () =>
    withAgendaDatabase(async (db) => {
      const schedule = await setupReservations(db);
      const { parent, first, second } = schedule;
      const commands = [
        await place(db, first, "2026-11-17T14:00:00Z", "2026-11-17T14:30:00Z", parent.id),
        await place(db, second, "2026-11-17T14:00:00Z", "2026-11-17T14:30:00Z", parent.id),
      ];
      const results = await Promise.all(commands.map((command) => run(schedule, command)));
      expect(results.filter((result) => result.status === "saved")).toHaveLength(1);
      expect(results.filter((result) => result.status === "conflict")).toHaveLength(1);
      expect(
        await db.todoReservation.count({
          where: { startsAt: new Date("2026-11-17T14:00:00Z"), removedAt: null },
        }),
      ).toBe(1);
    }));

  it("rolls back the reservation, its history, and the receipt when the block update fails", () =>
    withAgendaDatabase(async (db) => {
      const schedule = await setupReservations(db);
      const { parent, first } = schedule;
      const before = await reservation(db, first);
      const command = await place(
        db,
        first,
        "2026-11-17T14:00:00Z",
        "2026-11-17T14:30:00Z",
        parent.id,
      );
      await db.$executeRawUnsafe(`
        CREATE FUNCTION reject_block_change() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'test failure'; END $$`);
      await db.$executeRawUnsafe(`
        CREATE TRIGGER reject_block_change BEFORE UPDATE ON agenda_activity
        FOR EACH ROW EXECUTE FUNCTION reject_block_change()`);
      await expect(run(schedule, command)).rejects.toThrow();
      expect(await reservation(db, first)).toEqual(before);
      expect(await db.todoReservationRevision.count({ where: { entityId: first } })).toBe(1);
      expect(
        await db.agendaMutationReceipt.count({ where: { operationId: command.operationId } }),
      ).toBe(0);
    }));
});

async function placeActivity(db: PrismaClient, id: string, parentId: string) {
  return {
    operationId: randomUUID(),
    kind: "place_activity" as const,
    activityId: id,
    expectedRevision: (await activity(db, id)).revision,
    startsAt: (await activity(db, id)).startsAt!.toISOString(),
    parent: { activityId: parentId, expectedRevision: (await activity(db, parentId)).revision },
  };
}
