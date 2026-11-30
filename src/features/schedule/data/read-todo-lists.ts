import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import type { TodoListPage, TodoPage } from "../application/todo-list-page";
import { todoListSelect, toTodoItem, toTodoList } from "./todo-projection";

const pageSize = 30;

export async function readTodoLists(
  db: PrismaClient,
  workspaceId: string,
  after: string | null = null,
): Promise<TodoListPage> {
  const rows = await db.todoList.findMany({
    where: { workspaceId, archivedAt: null, ...startingAfter(after) },
    orderBy: { id: "asc" },
    take: pageSize + 1,
    select: todoListSelect,
  });
  return page(rows.map(toTodoList));
}

export async function readTodos(
  db: PrismaClient,
  workspaceId: string,
  listId: string,
  after: string | null = null,
): Promise<TodoPage> {
  const rows = await db.todo.findMany({
    where: {
      workspaceId,
      listId,
      archivedAt: null,
      list: { archivedAt: null },
      ...startingAfter(after),
    },
    orderBy: { id: "asc" },
    take: pageSize + 1,
  });
  return page(rows.map(toTodoItem));
}

function startingAfter(id: string | null) {
  return id ? { id: { gt: id } } : {};
}

/** One more row than the page tells whether there is a next one. */
function page<Row extends { id: string }>(rows: Row[]) {
  const items = rows.slice(0, pageSize);
  return { items, nextCursor: rows.length > pageSize ? items[pageSize - 1].id : null };
}
