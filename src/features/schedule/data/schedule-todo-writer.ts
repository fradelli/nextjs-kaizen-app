import "server-only";
import type { ScheduleCommandOf, ScheduleSaved } from "../application/schedule-command";
import { recordTodoRows } from "./schedule-history";
import { moveTodosToList } from "./schedule-todo-placement-writer";
import {
  activeList,
  activeTodo,
  AffectedDates,
  ensureRevision,
  inboxList,
  type WriteContext,
} from "./schedule-write.utils";

export async function createTodo(
  context: WriteContext,
  command: ScheduleCommandOf<"create_todo">,
): Promise<ScheduleSaved> {
  const { tx, workspaceId, now } = context;
  const list = command.listId
    ? await activeList(context, command.listId)
    : await inboxList(context);
  const todo = await tx.todo.create({
    data: {
      workspaceId,
      listId: list.id,
      title: command.title,
      estimatedMinutes: command.estimatedMinutes,
    },
  });
  await tx.todoPlacementVersion.create({
    data: {
      workspaceId,
      todoId: todo.id,
      listId: list.id,
      colorKey: list.colorKey,
      effectiveFrom: now,
    },
  });
  await recordTodoRows(tx, workspaceId, [todo]);
  return new AffectedDates().saved(todo);
}

export async function updateTodo(
  context: WriteContext,
  command: ScheduleCommandOf<"update_todo">,
): Promise<ScheduleSaved> {
  const todo = await activeTodo(context, command.todoId);
  ensureRevision(todo, command.expectedRevision);
  return saveTodo(context, todo.id, {
    title: command.title,
    estimatedMinutes: command.estimatedMinutes,
  });
}

export async function completeTodo(
  context: WriteContext,
  command: ScheduleCommandOf<"complete">,
): Promise<ScheduleSaved> {
  const todo = await activeTodo(context, command.todoId);
  ensureRevision(todo, command.expectedRevision);
  return saveTodo(context, todo.id, {
    completedAt: command.completed ? (todo.completedAt ?? context.now) : null,
  });
}

export async function changeTodoList(
  context: WriteContext,
  command: ScheduleCommandOf<"change_list">,
): Promise<ScheduleSaved> {
  const todo = await activeTodo(context, command.todoId);
  ensureRevision(todo, command.expectedRevision);
  const list = await activeList(context, command.listId);
  const affected = new AffectedDates();
  if (todo.listId === list.id) return affected.saved(todo);
  await moveTodosToList(context, [todo], list, affected);
  return {
    ...affected.saved({ id: todo.id, revision: todo.revision + 1 }),
    affectedGroupIds: [todo.listId, list.id],
    affectedTodoIds: [todo.id],
  };
}

/** A task appears on every date where it is scheduled. */
async function saveTodo(
  { tx, workspaceId }: WriteContext,
  id: string,
  data: { title?: string; estimatedMinutes?: number | null; completedAt?: Date | null },
) {
  const updated = await tx.todo.update({
    where: { workspaceId_id: { workspaceId, id } },
    data: { ...data, revision: { increment: 1 } },
  });
  await recordTodoRows(tx, workspaceId, [updated]);
  const reservations = await tx.todoReservation.findMany({
    where: { workspaceId, todoId: id, removedAt: null },
  });
  const affected = new AffectedDates();
  reservations.forEach((row) => affected.addInterval(row));
  return affected.saved(updated);
}
