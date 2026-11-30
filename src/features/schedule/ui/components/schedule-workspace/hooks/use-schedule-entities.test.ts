import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  listFixture,
  patchFixture,
  todoFixture,
} from "../../../../../../../tests/support/schedule-fixtures";
import type { TodoPage } from "../../../../application/todo-list-page";
import type { ScheduleEntitySource } from "../schedule-workspace.types";
import { useScheduleEntities } from "./use-schedule-entities";

const list = (id: string, revision = 0) => listFixture({ id, revision });
const todo = (id: string, listId = "a", revision = 0) => todoFixture({ id, listId, revision });
const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id);

function setup() {
  const source: ScheduleEntitySource = {
    initialLists: { items: [list("a")], nextCursor: "next" },
    initialTodos: { listId: "a", page: { items: [todo("one")], nextCursor: "more" } },
    tags: [],
  };
  const loadLists = vi.fn().mockResolvedValue({ items: [list("b")], nextCursor: null });
  const loadTodos = vi.fn().mockResolvedValue({ items: [todo("two")], nextCursor: null });
  const report = vi.fn();
  const hook = renderHook(
    (props) => useScheduleEntities({ ...props, loadLists, loadTodos }, report),
    { initialProps: source },
  );
  return { ...hook, source, loadLists, loadTodos, report };
}

describe("lists, tasks and tags of the page", () => {
  it("keeps the latest revision in whatever order the responses arrive", () => {
    const { result } = setup();
    act(() => result.current.applyPatch(patchFixture({ groups: [list("b", 2)] })));
    act(() => result.current.applyPatch(patchFixture({ groups: [list("b", 1)] })));
    expect(result.current.lists.items[1].revision).toBe(2);
    act(() => result.current.applyPatch(patchFixture({ todos: [todo("one", "a", 2)] })));
    act(() => result.current.applyPatch(patchFixture({ todos: [todo("one", "a", 1)] })));
    expect(result.current.tasksOf("a").items[0].revision).toBe(2);
  });

  it("moves a task to a list that is not loaded, without a copy in the previous one", () => {
    const { result } = setup();
    act(() => result.current.applyPatch(patchFixture({ todos: [todo("one", "b", 1)] })));
    expect(result.current.tasksOf("a").items).toEqual([]);
    expect(result.current.tasksOf("b")).toMatchObject({ items: [{ id: "one" }], loaded: false });
  });

  it("removes tasks, and lists with their tasks", () => {
    const { result } = setup();
    act(() => result.current.applyPatch(patchFixture({ removedTodoIds: ["one"] })));
    expect(result.current.tasksOf("a").items).toEqual([]);
    act(() => result.current.applyPatch(patchFixture({ removedGroupIds: ["a"] })));
    expect(result.current.lists.items).toEqual([]);
    expect(result.current.tasksOf("a").loaded).toBe(false);
  });

  it("loads the next pages", async () => {
    const { result, loadLists, loadTodos } = setup();
    await act(() => result.current.loadTasks("a", result.current.tasksOf("a").nextCursor));
    expect(loadTodos).toHaveBeenCalledExactlyOnceWith("a", "more");
    expect(ids(result.current.tasksOf("a").items)).toEqual(["one", "two"]);
    expect(result.current.tasksOf("a").nextCursor).toBeNull();
    await act(() => result.current.loadMoreLists());
    expect(loadLists).toHaveBeenCalledExactlyOnceWith("next");
    expect(ids(result.current.lists.items)).toEqual(["a", "b"]);
  });

  it("reports a failure and allows another attempt", async () => {
    const { result, loadTodos, report } = setup();
    loadTodos.mockRejectedValueOnce(new Error("offline"));
    await act(() => result.current.loadTasks("b"));
    expect(report).toHaveBeenCalledOnce();
    expect(result.current.tasksOf("b").loaded).toBe(false);
    await act(() => result.current.loadTasks("b"));
    expect(result.current.tasksOf("b").loaded).toBe(true);
  });

  it("reads a list once at a time and ignores the answer of a removed one", async () => {
    const { result, loadTodos } = setup();
    const answer = Promise.withResolvers<TodoPage>();
    loadTodos.mockReturnValue(answer.promise);
    let loading!: Promise<void>;
    act(() => {
      loading = result.current.loadTasks("a");
      void result.current.loadTasks("a");
    });
    expect(loadTodos).toHaveBeenCalledOnce();
    act(() => result.current.applyPatch(patchFixture({ removedGroupIds: ["a"] })));
    await act(async () => {
      answer.resolve({ items: [todo("late")], nextCursor: null });
      await loading;
    });
    expect(result.current.tasksOf("a")).toMatchObject({ items: [], loaded: false });
  });

  it("takes the rows of a new render of the server without losing the loaded ones", async () => {
    const { result, rerender, source } = setup();
    await act(() => result.current.loadMoreLists());
    rerender({
      initialLists: { items: [list("a", 3)], nextCursor: "next" },
      initialTodos: { listId: "a", page: { items: [todo("new")], nextCursor: null } },
      tags: [{ id: "tag", name: "Study", colorKey: "blue", revision: 0, systemKey: null }],
    });
    expect(result.current.lists).toMatchObject({
      items: [{ id: "a", revision: 3 }, { id: "b" }],
      nextCursor: null,
    });
    expect(ids(result.current.tasksOf("a").items)).toEqual(["one", "new"]);
    expect(ids(result.current.tags)).toEqual(["tag"]);
    rerender({ ...source, initialTodos: null });
    expect(ids(result.current.tasksOf("a").items)).toEqual(["one", "new"]);
  });
});
