import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { touchBlocks } from "./schedule-activity-links";
import type { AffectedDates, WriteContext } from "./schedule-write.utils";

/** Moves tasks, and takes their future reservations out of the blocks of the previous list. */
export async function moveTodosToList(
  context: WriteContext,
  todos: readonly Prisma.TodoGetPayload<object>[],
  list: { id: string; colorKey: string | null },
  affected: AffectedDates,
) {
  const { tx, workspaceId, now } = context;
  const movedIds = todos.filter((todo) => todo.listId !== list.id).map((todo) => todo.id);
  if (movedIds.length === 0) return;
  const future = {
    workspaceId,
    todoId: { in: movedIds },
    startsAt: { gte: now },
    removedAt: null,
  };
  // Read before the update, which clears the link to each block.
  const linked = await tx.todoReservation.findMany({
    where: future,
    select: { parentActivityId: true },
  });
  const rows = await tx.todoReservation.updateManyAndReturn({
    where: future,
    data: { parentActivityId: null, colorKey: list.colorKey, revision: { increment: 1 } },
  });
  rows.forEach((row) => affected.addInterval(row));
  await touchBlocks(
    context,
    linked.map((row) => row.parentActivityId),
    affected,
  );
  await tx.todo.updateMany({
    where: { workspaceId, id: { in: movedIds } },
    data: { listId: list.id, revision: { increment: 1 } },
  });
}
