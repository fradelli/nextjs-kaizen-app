import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { TodoItem, TodoList } from "../application/todo-list-page";

export const tagSelect = {
  id: true,
  name: true,
  colorKey: true,
  revision: true,
  systemKey: true,
} satisfies Prisma.AgendaTagSelect;

export const todoListSelect = {
  id: true,
  name: true,
  colorKey: true,
  revision: true,
  systemKey: true,
  _count: { select: { todos: { where: { archivedAt: null, completedAt: null } } } },
} satisfies Prisma.TodoListSelect;

export function toTodoList({
  _count,
  ...list
}: Prisma.TodoListGetPayload<{ select: typeof todoListSelect }>): TodoList {
  return { ...list, incompleteCount: _count.todos };
}

export function toTodoItem(todo: Prisma.TodoGetPayload<object>): TodoItem {
  const { id, listId, title, revision, estimatedMinutes, completedAt } = todo;
  return {
    id,
    listId,
    title,
    revision,
    estimatedMinutes,
    completedAt: completedAt?.toISOString() ?? null,
  };
}
