import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { executeScheduleCommand } from "@/features/schedule/data/execute-schedule-command";
import { readTodoLists, readTodos } from "@/features/schedule/data/read-todo-lists";
import { withAgendaDatabase } from "./fixtures/agenda-database.fixture";
import { setupSchedule } from "./fixtures/schedule-workspace.fixture";

const dates = ["2026-11-16", "2026-11-17", "2026-11-18"];

describe("what the page receives after a command", () => {
  it("rejects an unknown command without reading anything", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId } = await setupSchedule(db);
      expect(await executeScheduleCommand(db, workspaceId, { kind: "unknown" }, dates)).toEqual({
        status: "invalid",
        code: "invalid_command",
      });
    }));

  it("sends the new task with its group, and no calendar", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId } = await setupSchedule(db);
      const result = await executeScheduleCommand(
        db,
        workspaceId,
        {
          operationId: randomUUID(),
          kind: "create_todo",
          listId: null,
          title: "Ler",
          estimatedMinutes: null,
        },
        dates,
      );
      expect(result.patch?.todos).toMatchObject([{ title: "Ler", completedAt: null }]);
      expect(result.patch?.groups).toMatchObject([{ systemKey: "inbox", incompleteCount: 1 }]);
      expect(result.patch?.calendar).toBeUndefined();
    }));

  it("sends only the loaded dates of a changed activity", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId, parent } = await setupSchedule(db);
      const result = await executeScheduleCommand(
        db,
        workspaceId,
        {
          operationId: randomUUID(),
          kind: "move_activity",
          activityId: parent.id,
          expectedRevision: 0,
          startsAt: "2026-11-25T12:00:00Z",
          policy: "keep",
        },
        dates,
      );
      expect(result.patch?.calendar).toEqual({
        dates: ["2026-11-17", "2026-11-25"],
        refreshedDates: ["2026-11-17"],
        range: { activities: [], reservations: [] },
      });
    }));

  it("refreshes every loaded date after a conflict", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId, parent } = await setupSchedule(db);
      const result = await executeScheduleCommand(
        db,
        workspaceId,
        {
          operationId: randomUUID(),
          kind: "delete_activity",
          activityId: parent.id,
          expectedRevision: 9,
          policy: "keep",
        },
        dates,
      );
      expect(result.status).toBe("conflict");
      expect(result.patch?.calendar?.refreshedDates).toEqual(dates);
      expect(result.patch?.calendar?.range.activities).toMatchObject([{ id: parent.id }]);
    }));

  it("removes an empty group without reading the rest", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId, repo } = await setupSchedule(db);
      const list = await repo.execute({
        operationId: randomUUID(),
        kind: "create_list",
        name: "Vazio",
        colorKey: null,
      });
      if (list.status !== "saved") throw new Error(list.code);
      const result = await executeScheduleCommand(
        db,
        workspaceId,
        {
          operationId: randomUUID(),
          kind: "delete_list",
          listId: list.id,
          expectedRevision: 0,
          policy: "keep",
        },
        dates,
      );
      expect(result.patch).toEqual({
        groups: [],
        removedGroupIds: [list.id],
        todos: [],
        removedTodoIds: [],
        tags: [],
      });
    }));

  it("pages the tasks of a list", () =>
    withAgendaDatabase(async (db) => {
      const { workspaceId, repo, task } = await setupSchedule(db);
      const { listId } = await db.todo.findUniqueOrThrow({ where: { id: task.id } });
      for (let index = 0; index < 30; index++)
        await repo.execute({
          operationId: randomUUID(),
          kind: "create_todo",
          listId,
          title: `Tarefa ${index}`,
          estimatedMinutes: null,
        });
      const first = await readTodos(db, workspaceId, listId);
      expect(first.items).toHaveLength(30);
      const second = await readTodos(db, workspaceId, listId, first.nextCursor);
      expect(second.items).toHaveLength(1);
      expect(second.nextCursor).toBeNull();
      const lists = await readTodoLists(db, workspaceId);
      expect(lists).toMatchObject({ items: [{ incompleteCount: 31 }], nextCursor: null });
    }));
});
