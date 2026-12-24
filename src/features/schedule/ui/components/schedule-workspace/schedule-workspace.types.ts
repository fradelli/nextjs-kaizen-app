import type { ReactNode } from "react";
import type {
  ScheduleCalendarPatch,
  ScheduleCommand,
  ScheduleResult,
  ScheduleTag,
} from "../../../application/schedule-command";
import type { ScheduleRange } from "../../../application/schedule-range";
import type { TodoItem, TodoListPage, TodoPage } from "../../../application/todo-list-page";

/** Without an id it creates an activity in the interval. */
export type ActivityEditor = {
  kind: "activity";
  id?: string;
  date: string;
  start?: string;
  end?: string;
  endDate?: string;
  /** Opened by the button of the panel: the title takes the focus, and the button gets it back. */
  fromPanel?: true;
};
export type ScheduleEditor =
  ActivityEditor | { kind: "reserve"; id: string } | { kind: "todo"; todo: TodoItem } | null;
/** Lists, tasks and tags that the page read with the calendar. */
export type ScheduleEntitySource = {
  initialLists: TodoListPage;
  initialTodos: { listId: string; page: TodoPage } | null;
  tags: ScheduleTag[];
};
export type ScheduleLoaders = {
  loadLists: (after: string | null) => Promise<TodoListPage>;
  loadTodos: (listId: string, after: string | null) => Promise<TodoPage>;
};
export type ScheduleWorkspaceProps = ScheduleEntitySource &
  ScheduleLoaders & {
    children: ReactNode;
    onCalendarPatch: (patch: ScheduleCalendarPatch) => void;
    range: ScheduleRange;
    date: string;
    visibleDates: readonly string[];
    requestTraining?: (date: string, start: string, end: string) => void;
    mutate: (input: ScheduleCommand) => Promise<ScheduleResult>;
  };
