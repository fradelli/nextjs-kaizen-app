import type { SchedulePatch, ScheduleTag } from "../../../application/schedule-command";
import type { TodoItem, TodoListPage, TodoPage } from "../../../application/todo-list-page";
import type { ScheduleEntitySource } from "./schedule-workspace.types";

type Row = { id: string; revision: number };

/** Lists, tasks and tags that the open page knows. */
type ScheduleEntities = {
  lists: TodoListPage;
  /** Loaded tasks of each list. */
  pages: ReadonlyMap<string, TodoPage>;
  /** Tasks that changed in this page, also in lists that are not loaded. */
  changedTodos: ReadonlyMap<string, TodoItem>;
  tags: ReadonlyMap<string, ScheduleTag>;
  // A response that started before a removal must not bring the row back.
  removedTodos: ReadonlySet<string>;
  removedLists: ReadonlySet<string>;
};

type EntityAction =
  | { type: "refresh"; source: ScheduleEntitySource }
  | { type: "patch"; patch: SchedulePatch }
  | { type: "lists"; page: TodoListPage }
  | { type: "tasks"; listId: string; page: TodoPage; append: boolean };

export function initialEntities(source: ScheduleEntitySource): ScheduleEntities {
  const { initialLists, initialTodos, tags } = source;
  return {
    lists: initialLists,
    pages: new Map(initialTodos ? [[initialTodos.listId, initialTodos.page]] : []),
    changedTodos: new Map(),
    tags: byId(tags),
    removedTodos: new Set(),
    removedLists: new Set(),
  };
}

export function reduceEntities(state: ScheduleEntities, action: EntityAction): ScheduleEntities {
  switch (action.type) {
    case "refresh":
      return refresh(state, action.source);
    case "patch":
      return applyPatch(state, action.patch);
    case "lists":
      return { ...state, lists: withLists(state, action.page.items, action.page.nextCursor) };
    case "tasks":
      return addTasks(state, action.listId, action.page, action.append);
  }
}

/** Tasks of a list, with the changes that its loaded page may not have. */
export function tasksOf(state: ScheduleEntities, listId: string) {
  const page = state.pages.get(listId);
  const changes = [...state.changedTodos.values()].filter((todo) => todo.listId === listId);
  return {
    items: mergeRows(page?.items ?? [], changes).filter((todo) => !state.removedTodos.has(todo.id)),
    nextCursor: page?.nextCursor ?? null,
    loaded: page !== undefined,
  };
}

function refresh(state: ScheduleEntities, source: ScheduleEntitySource): ScheduleEntities {
  const { initialLists, initialTodos, tags } = source;
  const refreshed = {
    ...state,
    lists: withLists(state, initialLists.items, state.lists.nextCursor),
    tags: byId(mergeRows([...state.tags.values()], tags)),
  };
  if (!initialTodos) return refreshed;
  return addTasks(refreshed, initialTodos.listId, initialTodos.page, true);
}

function applyPatch(state: ScheduleEntities, patch: SchedulePatch): ScheduleEntities {
  const removedLists = new Set([...state.removedLists, ...patch.removedGroupIds]);
  const removedTodos = new Set([...state.removedTodos, ...patch.removedTodoIds]);
  const changedTodos = byId(mergeRows([...state.changedTodos.values()], patch.todos));
  const pages = new Map<string, TodoPage>();
  for (const [listId, page] of state.pages) {
    if (removedLists.has(listId)) continue;
    const items = page.items.filter(
      (todo) =>
        !removedTodos.has(todo.id) && (changedTodos.get(todo.id)?.listId ?? listId) === listId,
    );
    pages.set(listId, { ...page, items });
  }
  const next = { ...state, removedLists, removedTodos, changedTodos, pages };
  return {
    ...next,
    lists: withLists(next, patch.groups, state.lists.nextCursor),
    tags: byId(mergeRows([...state.tags.values()], patch.tags)),
  };
}

function addTasks(
  state: ScheduleEntities,
  listId: string,
  page: TodoPage,
  append: boolean,
): ScheduleEntities {
  if (state.removedLists.has(listId)) return state;
  const known = append ? (state.pages.get(listId)?.items ?? []) : [];
  const items = mergeRows(known, page.items).filter(
    (todo) =>
      !state.removedTodos.has(todo.id) &&
      (state.changedTodos.get(todo.id)?.listId ?? listId) === listId,
  );
  return { ...state, pages: new Map(state.pages).set(listId, { ...page, items }) };
}

function withLists(
  state: ScheduleEntities,
  items: TodoListPage["items"],
  nextCursor: string | null,
): TodoListPage {
  return {
    items: mergeRows(state.lists.items, items).filter((list) => !state.removedLists.has(list.id)),
    nextCursor,
  };
}

/** The latest revision of each row wins, in whatever order the responses arrive. */
function mergeRows<Item extends Row>(known: readonly Item[], incoming: readonly Item[]) {
  const rows = byId(known);
  for (const row of incoming)
    if ((rows.get(row.id)?.revision ?? -1) <= row.revision) rows.set(row.id, row);
  return [...rows.values()];
}

function byId<Item extends Row>(rows: readonly Item[]) {
  return new Map(rows.map((row) => [row.id, row]));
}
