import { useReducer, useRef, useState } from "react";
import { initialEntities, reduceEntities, tasksOf } from "../schedule-workspace.entities";
import type { ScheduleEntitySource, ScheduleLoaders } from "../schedule-workspace.types";
import type { SchedulePatch } from "../../../../application/schedule-command";

/** Lists, tasks and tags of the page, with the ones loaded on demand. */
export function useScheduleEntities(
  {
    initialLists,
    initialTodos,
    tags,
    loadLists,
    loadTodos,
  }: ScheduleEntitySource & ScheduleLoaders,
  report: () => void,
) {
  const [source, setSource] = useState<ScheduleEntitySource>({ initialLists, initialTodos, tags });
  const [entities, dispatch] = useReducer(reduceEntities, source, initialEntities);
  const loading = useRef(new Set<string>());
  if (
    source.initialLists !== initialLists ||
    source.initialTodos !== initialTodos ||
    source.tags !== tags
  ) {
    const next = { initialLists, initialTodos, tags };
    setSource(next);
    dispatch({ type: "refresh", source: next });
  }

  async function loadOnce(key: string, load: () => Promise<void>) {
    if (loading.current.has(key)) return;
    loading.current.add(key);
    try {
      await load();
    } catch {
      report();
    } finally {
      loading.current.delete(key);
    }
  }
  const loadTasks = (listId: string, after: string | null = null) =>
    loadOnce(listId, async () => {
      const page = await loadTodos(listId, after);
      dispatch({ type: "tasks", listId, page, append: after !== null });
    });
  const loadMoreLists = () =>
    loadOnce("lists", async () => {
      dispatch({ type: "lists", page: await loadLists(entities.lists.nextCursor) });
    });

  return {
    lists: entities.lists,
    tags: [...entities.tags.values()],
    changedTodos: entities.changedTodos,
    tasksOf: (listId: string) => tasksOf(entities, listId),
    applyPatch: (patch: SchedulePatch) => dispatch({ type: "patch", patch }),
    loadTasks,
    loadMoreLists,
  };
}
