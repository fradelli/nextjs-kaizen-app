import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { ScheduleRange } from "@/features/schedule/application/schedule-range";
import { readScheduleRange } from "@/features/schedule/data/read-schedule-range";
import { isTimed, validateIntent } from "@/features/schedule/ui/schedule-intent";
import { intentCommand } from "@/features/schedule/ui/schedule-intent-command";
import { instantMinute } from "@/features/schedule/ui/schedule-minutes";
import { withAgendaDatabase } from "./fixtures/agenda-database.fixture";
import { saved, setupSchedule } from "./fixtures/schedule-workspace.fixture";

describe("schedule gestures", () => {
  it("persists gesture commands once and rejects a stale move or a resize cutting a reservation", () =>
    withAgendaDatabase(async (db) => {
      const { repo, workspaceId, parent, task } = await setupSchedule(db);
      const read = () =>
        readScheduleRange(
          db,
          workspaceId,
          new Date("2026-11-17T00:00:00Z"),
          new Date("2026-11-19T00:00:00Z"),
        );
      const range = await read();
      const findBlock = (rows: ScheduleRange["activities"]) =>
        rows.filter(isTimed).find((row) => row.id === parent.id)!;
      const activity = findBlock(range.activities);
      const persistedTodo = await db.todo.findUniqueOrThrow({ where: { id: task.id } });
      const todo = { ...persistedTodo, completedAt: null };
      const intent = validateIntent(
        {
          kind: "reserve",
          todo,
          newBlockTitle: "",
          parent: activity,
          start: instantMinute("2026-11-17T13:00:00Z"),
          end: instantMinute("2026-11-17T13:30:00Z"),
        },
        range,
      );
      if (intent.kind !== "reserve") throw new Error("Expected a reservation");
      const command = { ...intentCommand(intent), operationId: randomUUID() };
      const first = saved(await repo.execute(command));
      expect(saved(await repo.execute(command)).id).toBe(first.id);
      expect(await db.todoReservation.count({ where: { workspaceId, todoId: task.id } })).toBe(1);
      const updated = findBlock((await read()).activities);
      const cut = {
        kind: "resize" as const,
        activity: updated,
        start: instantMinute(updated.startsAt),
        end: instantMinute("2026-11-17T13:15:00Z"),
      };
      expect(
        (await repo.execute({ ...intentCommand(cut), operationId: randomUUID() })).status,
      ).toBe("invalid");
      expect(
        (await db.agendaActivity.findUniqueOrThrow({ where: { id: parent.id } })).revision,
      ).toBe(updated.revision);
      const move = {
        kind: "move" as const,
        activity: updated,
        start: instantMinute("2026-11-18T12:00:00Z"),
        end: instantMinute("2026-11-18T15:00:00Z"),
      };
      saved(await repo.execute({ ...intentCommand(move, "shift"), operationId: randomUUID() }));
      expect(
        (
          await repo.execute({
            ...intentCommand({ ...move, start: move.start + 15, end: move.end + 15 }),
            operationId: randomUUID(),
          })
        ).status,
      ).toBe("conflict");
      const reread = await read();
      expect(reread.reservations.find((row) => row.id === first.id)).toMatchObject({
        todoId: task.id,
        startsAt: "2026-11-18T13:00:00.000Z",
        parentActivityId: parent.id,
      });
    }));
  it("links and unlinks one activity, and refuses cycles, depth, conflicts, and stale blocks", () =>
    withAgendaDatabase(async (db) => {
      const { repo, workspaceId, parent, task } = await setupSchedule(db);
      const row = (id: string) => db.agendaActivity.findUniqueOrThrow({ where: { id } });
      const create = async (title: string, startsAt: string, endsAt: string) =>
        saved(
          await repo.execute({
            operationId: randomUUID(),
            kind: "create_activity",
            title,
            startsAt,
            endsAt,
          }),
        ).id;
      const daily = await create("Daily", "2026-11-17T18:00:00Z", "2026-11-17T18:15:00Z");
      const place = async (activityId: string, startsAt: string, parentId: string | null) => ({
        operationId: randomUUID(),
        kind: "place_activity" as const,
        activityId,
        expectedRevision: (await row(activityId)).revision,
        startsAt,
        parent: parentId
          ? { activityId: parentId, expectedRevision: (await row(parentId)).revision }
          : null,
      });
      const status = async (...args: Parameters<typeof place>) =>
        (await repo.execute(await place(...args))).status;

      const command = await place(daily, "2026-11-17T13:00:00Z", parent.id);
      const first = saved(await repo.execute(command));
      expect(await repo.execute(command)).toEqual(first);
      expect(await row(daily)).toMatchObject({
        parentActivityId: parent.id,
        endsAt: new Date("2026-11-17T13:15:00Z"),
      });
      const range = await readScheduleRange(
        db,
        workspaceId,
        new Date("2026-11-17T00:00:00Z"),
        new Date("2026-11-18T00:00:00Z"),
      );
      expect(range.activities.find((item) => item.id === parent.id)?.linkedCount).toBe(1);

      // Same time, only the link changes; then back inside.
      saved(await repo.execute(await place(daily, "2026-11-17T13:00:00Z", null)));
      expect(await row(daily)).toMatchObject({
        parentActivityId: null,
        startsAt: new Date("2026-11-17T13:00:00Z"),
      });
      saved(await repo.execute(await place(daily, "2026-11-17T13:00:00Z", parent.id)));
      expect(await db.agendaActivity.count({ where: { workspaceId, title: "Daily" } })).toBe(1);

      saved(
        await repo.execute({
          ...(await place(daily, "2026-11-17T13:00:00Z", parent.id)),
          endsAt: "2026-11-17T13:30:00Z",
        }),
      );
      expect((await row(daily)).endsAt).toEqual(new Date("2026-11-17T13:30:00Z"));
      for (const endsAt of ["2026-11-17T13:00:00Z", "2026-11-17T13:10:00Z", "2026-11-17T16:00:00Z"])
        expect(
          (
            await repo.execute({
              ...(await place(daily, "2026-11-17T13:00:00Z", parent.id)),
              endsAt,
            })
          ).status,
        ).toBe("invalid");
      saved(
        await repo.execute({
          ...(await place(daily, "2026-11-17T13:00:00Z", parent.id)),
          endsAt: "2026-11-17T13:15:00Z",
        }),
      );

      const other = await create("Other", "2026-11-17T18:00:00Z", "2026-11-17T18:30:00Z");
      expect(await status(other, "2026-11-17T12:45:00Z", parent.id)).toBe("invalid");
      expect(await status(other, "2026-11-17T14:45:00Z", parent.id)).toBe("invalid");
      expect(await status(other, "2026-11-17T13:00:00Z", daily)).toBe("invalid");
      expect(await status(other, "2026-11-17T18:00:00Z", other)).toBe("invalid");
      expect(await status(parent.id, "2026-11-17T18:00:00Z", other)).toBe("invalid");
      const stale = await place(other, "2026-11-17T14:00:00Z", parent.id);
      saved(await repo.execute(await place(daily, "2026-11-17T13:15:00Z", parent.id)));
      expect((await repo.execute(stale)).status).toBe("conflict");
      expect(await row(other)).toMatchObject({ parentActivityId: null, revision: 0 });

      // A task cannot go inside a linked activity, and takes only the free time of the block.
      const reserve = async (parentActivityId: string, startsAt: string) =>
        repo.execute({
          operationId: randomUUID(),
          kind: "reserve",
          todoId: task.id,
          expectedRevision: task.revision,
          parentActivityId,
          expectedParentRevision: (await row(parentActivityId)).revision,
          startsAt,
        });
      expect((await reserve(daily, "2026-11-17T13:15:00Z")).status).toBe("invalid");
      expect((await reserve(parent.id, "2026-11-17T13:15:00Z")).status).toBe("invalid");

      // Shifting the block takes the linked activity; resizing it out of the block unlinks it.
      saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "move_activity",
          activityId: parent.id,
          expectedRevision: (await row(parent.id)).revision,
          startsAt: "2026-11-17T13:00:00Z",
          policy: "shift",
        }),
      );
      expect(await row(daily)).toMatchObject({
        parentActivityId: parent.id,
        startsAt: new Date("2026-11-17T14:15:00Z"),
      });
      saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "resize_activity",
          activityId: daily,
          expectedRevision: (await row(daily)).revision,
          startsAt: "2026-11-17T14:15:00Z",
          endsAt: "2026-11-17T17:00:00Z",
        }),
      );
      expect((await row(daily)).parentActivityId).toBeNull();
    }));
  it("resizes either edge, keeps linked items, and refuses to cut a contained one", () =>
    withAgendaDatabase(async (db) => {
      const { repo, workspaceId, parent, task } = await setupSchedule(db);
      const reservation = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "reserve",
          todoId: task.id,
          expectedRevision: task.revision,
          parentActivityId: parent.id,
          expectedParentRevision: parent.revision,
          startsAt: "2026-11-17T12:30:00Z",
        }),
      );
      const child = await db.agendaActivity.create({
        data: {
          workspaceId,
          title: "Daily",
          parentActivityId: parent.id,
          startsAt: new Date("2026-11-17T14:30:00Z"),
          endsAt: new Date("2026-11-17T15:00:00Z"),
        },
      });
      const read = () => db.agendaActivity.findUniqueOrThrow({ where: { id: parent.id } });
      const resize = async (startsAt: string, endsAt: string) => ({
        operationId: randomUUID(),
        kind: "resize_activity" as const,
        activityId: parent.id,
        expectedRevision: (await read()).revision,
        startsAt,
        endsAt,
      });
      for (const [start, end] of [
        ["2026-11-17T12:45:00Z", "2026-11-17T15:00:00Z"],
        ["2026-11-17T12:00:00Z", "2026-11-17T14:45:00Z"],
        ["2026-11-17T15:00:00Z", "2026-11-17T15:00:00Z"],
        ["2026-11-17T11:10:00Z", "2026-11-17T15:00:00Z"],
      ])
        expect((await repo.execute(await resize(start, end))).status).toBe("invalid");
      const command = await resize("2026-11-17T09:00:00Z", "2026-11-17T15:00:00Z");
      const first = saved(await repo.execute(command));
      expect(await repo.execute(command)).toEqual(first);
      expect(await read()).toMatchObject({
        startsAt: new Date("2026-11-17T09:00:00Z"),
        endsAt: new Date("2026-11-17T15:00:00Z"),
        revision: command.expectedRevision + 1,
      });
      expect(await db.agendaActivity.findUniqueOrThrow({ where: { id: child.id } })).toMatchObject({
        parentActivityId: parent.id,
        startsAt: child.startsAt,
      });
      expect(
        await db.todoReservation.findUniqueOrThrow({ where: { id: reservation.id } }),
      ).toMatchObject({
        parentActivityId: parent.id,
        startsAt: new Date("2026-11-17T12:30:00Z"),
      });
      expect((await repo.execute({ ...command, operationId: randomUUID() })).status).toBe(
        "conflict",
      );
    }));
  it("reports every date of a touched block, so that its cached days get the new revision", () =>
    withAgendaDatabase(async (db) => {
      const { repo } = await setupSchedule(db);
      const create = async (title: string, startsAt: string, endsAt: string) =>
        saved(
          await repo.execute({
            operationId: randomUUID(),
            kind: "create_activity",
            title,
            startsAt,
            endsAt,
          }),
        );
      const trip = await create("Trip", "2026-11-20T12:00:00Z", "2026-11-22T12:00:00Z");
      const visit = await create("Visit", "2026-11-20T13:00:00Z", "2026-11-20T14:00:00Z");
      const dates = ["2026-11-20", "2026-11-21", "2026-11-22"];
      const placed = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "place_activity",
          activityId: visit.id,
          expectedRevision: visit.revision,
          startsAt: "2026-11-20T13:00:00Z",
          parent: { activityId: trip.id, expectedRevision: trip.revision },
        }),
      );
      expect(placed.affectedDates).toEqual(dates);
      const resized = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "resize_activity",
          activityId: visit.id,
          expectedRevision: placed.revision,
          startsAt: "2026-11-20T13:00:00Z",
          endsAt: "2026-11-20T15:00:00Z",
        }),
      );
      expect(resized.affectedDates).toEqual(dates);
    }));
});
