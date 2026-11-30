import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { touchBlocks } from "./schedule-activity-links";
import { recordReservationRows, recordTodoRows } from "./schedule-history";
import { ensure, type AffectedDates, type WriteContext } from "./schedule-write.utils";

type Todo = Prisma.TodoGetPayload<object>;
type Placement = { id: string; colorKey: string | null };

/** Starts a new placement after the latest one of each task, even with the same clock. */
export async function createPlacementVersions(
  { tx, workspaceId, now }: WriteContext,
  todos: readonly Todo[],
  list: Placement,
) {
  const latest = await tx.todoPlacementVersion.findMany({
    where: { workspaceId, todoId: { in: todos.map((row) => row.id) } },
    orderBy: [{ todoId: "asc" }, { effectiveFrom: "desc" }],
    distinct: ["todoId"],
  });
  const latestStart = new Map(latest.map((row) => [row.todoId, row.effectiveFrom.getTime()]));
  return tx.todoPlacementVersion.createManyAndReturn({
    data: todos.map((todo) => {
      const previous = latestStart.get(todo.id);
      ensure(previous !== undefined, "placement_missing");
      return {
        workspaceId,
        todoId: todo.id,
        listId: list.id,
        colorKey: list.colorKey,
        effectiveFrom: new Date(Math.max(now.getTime(), previous + 1)),
      };
    }),
  });
}

/** Moves tasks, and takes their future reservations out of the blocks of the previous list. */
export async function moveTodosToList(
  context: WriteContext,
  todos: readonly Todo[],
  list: Placement,
  affected: AffectedDates,
) {
  const { tx, workspaceId, now } = context;
  const moved = todos.filter((todo) => todo.listId !== list.id);
  if (moved.length === 0) return;
  const movedIds = moved.map((todo) => todo.id);
  const future = await tx.todoReservation.findMany({
    where: {
      workspaceId,
      todoId: { in: movedIds },
      startsAt: { gte: now },
      removedAt: null,
    },
    select: { todoId: true, parentActivityId: true },
  });
  const scheduledIds = new Set(future.map((row) => row.todoId));
  for (const placement of await createPlacementVersions(context, moved, list)) {
    if (!scheduledIds.has(placement.todoId)) continue;
    const rows = await tx.todoReservation.updateManyAndReturn({
      where: {
        workspaceId,
        todoId: placement.todoId,
        startsAt: { gte: now },
        removedAt: null,
      },
      data: {
        parentActivityId: null,
        placementVersionId: placement.id,
        colorKey: list.colorKey,
        revision: { increment: 1 },
      },
    });
    await recordReservationRows(tx, workspaceId, rows);
    rows.forEach((row) => affected.addInterval(row));
  }
  await touchBlocks(
    context,
    future.map((row) => row.parentActivityId),
    affected,
  );
  const updated = await tx.todo.updateManyAndReturn({
    where: { workspaceId, id: { in: movedIds } },
    data: { listId: list.id, revision: { increment: 1 } },
  });
  await recordTodoRows(tx, workspaceId, updated);
}
