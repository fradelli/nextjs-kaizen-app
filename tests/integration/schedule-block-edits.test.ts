import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { PrismaClient } from "@/generated/prisma/client";
import { withAgendaDatabase } from "./fixtures/agenda-database.fixture";
import { saved, setupSchedule } from "./fixtures/schedule-workspace.fixture";

const at = (time: string) => `2026-11-17T${time}:00.000Z`;

/** The block of the fixture, 12:00 to 15:00 UTC, with a task at 12:30 and an activity at 14:00. */
async function setupBlock(db: PrismaClient) {
  const schedule = await setupSchedule(db);
  const { repo, workspaceId, parent, task } = schedule;
  const reservation = saved(
    await repo.execute({
      operationId: randomUUID(),
      kind: "reserve",
      todoId: task.id,
      expectedRevision: task.revision,
      parentActivityId: parent.id,
      expectedParentRevision: parent.revision,
      startsAt: at("12:30"),
    }),
  );
  const daily = await db.agendaActivity.create({
    data: {
      workspaceId,
      title: "Daily",
      parentActivityId: parent.id,
      startsAt: at("14:00"),
      endsAt: at("14:30"),
    },
  });
  const readBlock = () => db.agendaActivity.findUniqueOrThrow({ where: { id: parent.id } });
  return {
    ...schedule,
    reservation,
    readBlock,
    readDaily: () => db.agendaActivity.findUniqueOrThrow({ where: { id: daily.id } }),
    readReservation: () => db.todoReservation.findUniqueOrThrow({ where: { id: reservation.id } }),
    update: async (startsAt: string, endsAt: string, policy: "keep" | "shift") =>
      repo.execute({
        operationId: randomUUID(),
        kind: "update_activity",
        activityId: parent.id,
        expectedRevision: (await readBlock()).revision,
        title: "Trabalho",
        scheduledDate: null,
        tagId: null,
        policy,
        startsAt,
        endsAt,
      }),
  };
}

describe("schedule block edits", () => {
  it.each(["keep", "shift"] as const)(
    "keeps the times and links of the items when only the start changes (%s)",
    (policy) =>
      withAgendaDatabase(async (db) => {
        const { update, readBlock, readDaily, readReservation, parent } = await setupBlock(db);
        const before = await readBlock();
        saved(await update(at("11:00"), at("15:00"), policy));
        expect(await readBlock()).toMatchObject({
          startsAt: new Date(at("11:00")),
          endsAt: new Date(at("15:00")),
          revision: before.revision + 1,
        });
        expect(await readDaily()).toMatchObject({
          parentActivityId: parent.id,
          startsAt: new Date(at("14:00")),
        });
        expect(await readReservation()).toMatchObject({
          parentActivityId: parent.id,
          startsAt: new Date(at("12:30")),
        });
      }),
  );

  it("refuses a new start that cuts an item inside the block", () =>
    withAgendaDatabase(async (db) => {
      const { update, readBlock } = await setupBlock(db);
      const before = await readBlock();
      expect(await update(at("12:45"), at("15:00"), "keep")).toEqual({
        status: "invalid",
        code: "occupied",
      });
      expect(await readBlock()).toEqual(before);
    }));

  it("links the kept items by the final interval when the block moves and grows", () =>
    withAgendaDatabase(async (db) => {
      const { update, readDaily, readReservation, parent } = await setupBlock(db);
      saved(await update(at("10:00"), at("14:30"), "keep"));
      expect((await readDaily()).parentActivityId).toBe(parent.id);
      saved(await update(at("09:00"), at("14:00"), "keep"));
      expect(await readDaily()).toMatchObject({
        parentActivityId: null,
        startsAt: new Date(at("14:00")),
      });
      expect((await readReservation()).parentActivityId).toBe(parent.id);
    }));

  it("shifts the items of a block that moves and refuses a new duration that cuts one", () =>
    withAgendaDatabase(async (db) => {
      const { update, readBlock, readDaily, readReservation, parent } = await setupBlock(db);
      const before = await readBlock();
      const countHistory = (entityId: string) =>
        db.agendaActivityRevision.count({ where: { entityId } });
      const history = await countHistory(parent.id);
      expect(await update(at("14:00"), at("16:15"), "shift")).toEqual({
        status: "invalid",
        code: "occupied",
      });
      expect(await readBlock()).toEqual(before);
      const result = saved(await update(at("14:00"), at("16:30"), "shift"));
      expect(result).toMatchObject({
        revision: before.revision + 1,
        affectedDates: ["2026-11-17"],
      });
      expect(await countHistory(parent.id)).toBe(history + 1);
      expect(await countHistory((await readDaily()).id)).toBe(1);
      expect(await readDaily()).toMatchObject({
        parentActivityId: parent.id,
        startsAt: new Date(at("16:00")),
        endsAt: new Date(at("16:30")),
      });
      expect(await readReservation()).toMatchObject({
        parentActivityId: parent.id,
        startsAt: new Date(at("14:30")),
      });
    }));

  it("keeps or frees a linked activity edited in the form, with one revision of its block", () =>
    withAgendaDatabase(async (db) => {
      const { repo, readBlock, readDaily, parent } = await setupBlock(db);
      const edit = async (startsAt: string, endsAt: string) => {
        const { revision } = await readBlock();
        saved(
          await repo.execute({
            operationId: randomUUID(),
            kind: "update_activity",
            activityId: (await readDaily()).id,
            expectedRevision: (await readDaily()).revision,
            title: "Daily",
            scheduledDate: null,
            tagId: null,
            policy: "keep",
            startsAt,
            endsAt,
          }),
        );
        expect((await readBlock()).revision).toBe(revision + 1);
      };
      await edit(at("13:30"), at("14:15"));
      expect((await readDaily()).parentActivityId).toBe(parent.id);
      await edit(at("14:45"), at("15:15"));
      expect((await readDaily()).parentActivityId).toBeNull();
    }));

  it("frees the past reservation of an archived task from its block with the list color", () =>
    withAgendaDatabase(async (db) => {
      const { repo, task, parent, setNow, readBlock, readReservation } = await setupBlock(db);
      setNow("2026-11-18T12:00:00Z");
      const todo = await db.todo.findUniqueOrThrow({
        where: { id: task.id },
        include: { list: true },
      });
      saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "delete_list",
          listId: todo.listId,
          expectedRevision: todo.list.revision,
          policy: "remove",
        }),
      );
      const placed = saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "place_reservation",
          reservationId: (await readReservation()).id,
          expectedRevision: (await readReservation()).revision,
          startsAt: at("16:00"),
          endsAt: at("16:30"),
          parent: null,
        }),
      );
      expect(await readReservation()).toMatchObject({ parentActivityId: null, colorKey: "purple" });
      await db.todoReservation.update({
        where: { id: placed.id },
        data: { parentActivityId: parent.id, colorKey: null },
      });
      saved(
        await repo.execute({
          operationId: randomUUID(),
          kind: "delete_activity",
          activityId: parent.id,
          expectedRevision: (await readBlock()).revision,
          policy: "keep",
        }),
      );
      expect(await readReservation()).toMatchObject({
        parentActivityId: null,
        removedAt: null,
        colorKey: "purple",
      });
    }));
});
