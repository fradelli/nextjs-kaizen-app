import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ScheduleCommandOf, ScheduleSaved } from "../application/schedule-command";
import { touchBlocks } from "./schedule-activity-links";
import { recordReservationRows, recordTodoRows } from "./schedule-history";
import { ensureSystemTags } from "./schedule-tag-writer";
import { createPlacementVersions, moveTodosToList } from "./schedule-todo-placement-writer";
import {
  activeList,
  AffectedDates,
  ensure,
  ensureRevision,
  inboxList,
  type WriteContext,
} from "./schedule-write.utils";

type Todo = Prisma.TodoGetPayload<object>;

export async function createList(
  context: WriteContext,
  command: ScheduleCommandOf<"create_list">,
): Promise<ScheduleSaved> {
  await ensureSystemTags(context);
  const list = await context.tx.todoList.create({
    data: { workspaceId: context.workspaceId, name: command.name, colorKey: command.colorKey },
  });
  return new AffectedDates().saved(list);
}

export async function updateList(
  context: WriteContext,
  command: ScheduleCommandOf<"update_list">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId } = context;
  const affected = new AffectedDates();
  const list = await activeList(context, command.listId);
  ensureRevision(list, command.expectedRevision);
  const row = await tx.todoList.update({
    where: { workspaceId_id: { workspaceId, id: list.id } },
    data: { name: command.name, colorKey: command.colorKey, revision: { increment: 1 } },
  });
  if (list.colorKey !== row.colorKey) await recolorTodos(context, row, affected);
  return affected.saved(row);
}

export async function deleteList(
  context: WriteContext,
  command: ScheduleCommandOf<"delete_list">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId, now } = context;
  const list = await activeList(context, command.listId);
  ensureRevision(list, command.expectedRevision);
  ensure(list.systemKey !== "inbox", "inbox_required");
  const todos = await todosOf(context, list.id);
  const target = command.policy === "keep" && todos.length > 0 ? await inboxList(context) : null;
  const affected = new AffectedDates();
  if (target) await moveTodosToList(context, todos, target, affected);
  else if (todos.length > 0) await archiveTodos(context, todos, affected);
  const updated = await tx.todoList.update({
    where: { workspaceId_id: { workspaceId, id: list.id } },
    data: { archivedAt: now, revision: { increment: 1 } },
  });
  return {
    ...affected.saved(updated),
    affectedGroupIds: [list.id, ...(target ? [target.id] : [])],
    affectedTodoIds: todos.map((todo) => todo.id),
  };
}

function todosOf({ tx, workspaceId }: WriteContext, listId: string) {
  return tx.todo.findMany({
    where: { workspaceId, listId, archivedAt: null },
    orderBy: { id: "asc" },
  });
}

/** Future reservations with no block show the color of the list. */
async function recolorTodos(
  context: WriteContext,
  list: { id: string; colorKey: string | null },
  affected: AffectedDates,
) {
  const { tx, workspaceId, now } = context;
  const todos = await todosOf(context, list.id);
  for (const placement of await createPlacementVersions(context, todos, list)) {
    const reservations = await tx.todoReservation.updateManyAndReturn({
      where: {
        workspaceId,
        todoId: placement.todoId,
        parentActivityId: null,
        removedAt: null,
        startsAt: { gte: now },
      },
      data: {
        colorKey: list.colorKey,
        placementVersionId: placement.id,
        revision: { increment: 1 },
      },
    });
    await recordReservationRows(tx, workspaceId, reservations);
    reservations.forEach((reservation) => affected.addInterval(reservation));
  }
}

async function archiveTodos(
  context: WriteContext,
  todos: readonly Todo[],
  affected: AffectedDates,
) {
  const { tx, workspaceId, now } = context;
  const ids = todos.map((todo) => todo.id);
  const removed = await tx.todoReservation.updateManyAndReturn({
    where: { workspaceId, todoId: { in: ids }, removedAt: null, startsAt: { gte: now } },
    data: { removedAt: now, revision: { increment: 1 } },
  });
  await recordReservationRows(tx, workspaceId, removed);
  removed.forEach((row) => affected.addInterval(row));
  await touchBlocks(
    context,
    removed.map((row) => row.parentActivityId),
    affected,
  );
  const archived = await tx.todo.updateManyAndReturn({
    where: { workspaceId, id: { in: ids } },
    data: { archivedAt: now, revision: { increment: 1 } },
  });
  await recordTodoRows(tx, workspaceId, archived);
}
