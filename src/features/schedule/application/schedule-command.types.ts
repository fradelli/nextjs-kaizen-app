import type { z } from "zod";
import type { scheduleCommandSchema } from "./schedule-command";
import type { TodoItem, TodoList } from "./todo-list-page";
import type { ScheduleRange } from "./schedule-range";

export type ScheduleCommand = z.infer<typeof scheduleCommandSchema>;
type WithoutOperation<T> = T extends { operationId: string } ? Omit<T, "operationId"> : never;
export type ScheduleCommandInput = WithoutOperation<ScheduleCommand>;
export type ScheduleCommandOf<Kind extends ScheduleCommand["kind"]> = Extract<
  ScheduleCommand,
  { kind: Kind }
>;
export type ScheduleInputOf<Kind extends ScheduleCommand["kind"]> = Extract<
  ScheduleCommandInput,
  { kind: Kind }
>;

export type ScheduleTag = {
  id: string;
  name: string;
  colorKey: string;
  revision: number;
  systemKey: string | null;
};
/** Days that changed. Only the refreshed ones, which the page had loaded, carry their rows. */
export type ScheduleCalendarPatch = {
  dates: string[];
  refreshedDates: string[];
  range: ScheduleRange;
};
export type SchedulePatch = {
  groups: TodoList[];
  removedGroupIds: string[];
  todos: TodoItem[];
  removedTodoIds: string[];
  tags: ScheduleTag[];
  calendar?: ScheduleCalendarPatch;
};

/** Stored as the receipt of the operation. */
export type ScheduleSaved = {
  status: "saved";
  id: string;
  revision: number;
  affectedDates: string[];
  affectedGroupIds?: string[];
  affectedTodoIds?: string[];
};
type ScheduleFailure = { status: "invalid" | "conflict" | "missing"; code: string };
export type ScheduleOutcome = ScheduleSaved | ScheduleFailure;
export type ScheduleResult =
  (ScheduleSaved & { patch: SchedulePatch }) | (ScheduleFailure & { patch?: SchedulePatch });
