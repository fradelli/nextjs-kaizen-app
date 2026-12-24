import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import type { ScheduleRange } from "../../../../application/schedule-range";
import { indexSchedule } from "../schedule-workspace.index";
import type { TodoItem } from "../../../../application/todo-list-page";
import type { ScheduleWorkspaceProps } from "../schedule-workspace.types";
import { useScheduleEntities } from "./use-schedule-entities";
import { useScheduleMutations } from "./use-schedule-mutations";

export function useScheduleWorkspaceData(props: ScheduleWorkspaceProps, closeEditor: () => void) {
  const t = useTranslations("schedule");
  const entities = useScheduleEntities(props, () =>
    toast.add({ title: t("errors.unavailable"), type: "error" }),
  );
  const { changedTodos } = entities;
  const mutations = useScheduleMutations({
    mutate: props.mutate,
    closeEditor,
    applyPatch: (patch) => {
      entities.applyPatch(patch);
      if (patch.calendar) props.onCalendarPatch(patch.calendar);
    },
  });
  const { range, index } = useMemo(() => {
    const range = withLatestTodos(props.range, changedTodos);
    return { range, index: indexSchedule(range) };
  }, [props.range, changedTodos]);
  return {
    ...entities,
    ...mutations,
    range,
    index,
    date: props.date,
    visibleDates: props.visibleDates,
    requestTraining: props.requestTraining,
  };
}

/** A task changed in the list shows the same title and checkbox in the calendar. */
function withLatestTodos(
  range: ScheduleRange,
  changes: ReadonlyMap<string, TodoItem>,
): ScheduleRange {
  const reservations = range.reservations.map((row) => {
    const todo = changes.get(row.todoId);
    if (!todo || todo.revision < row.todoRevision) return row;
    return {
      ...row,
      title: todo.title,
      completed: todo.completedAt !== null,
      todoRevision: todo.revision,
    };
  });
  return { ...range, reservations };
}
