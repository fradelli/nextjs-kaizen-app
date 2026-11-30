import type { ScheduleReservation } from "@/features/schedule/application/schedule-range";
import type { SchedulePatch } from "@/features/schedule/application/schedule-command";
import type { TodoItem, TodoList } from "@/features/schedule/application/todo-list-page";
import type { TimedActivity } from "@/features/schedule/ui/schedule-intent";
import { dayMinute } from "@/features/schedule/ui/schedule-minutes";

/** Monday of the fixtures; times are from Sao Paulo. */
export const monday = "2026-11-30";
export const tuesday = "2026-12-01";
export const mondayMinute = dayMinute(monday);
export const tuesdayMinute = dayMinute(tuesday);

/** Block from 09:00 to 12:00 on Monday. */
export function activityFixture(changes: Partial<TimedActivity> = {}): TimedActivity {
  return {
    id: "block",
    title: "Work",
    revision: 4,
    startsAt: "2026-11-30T12:00:00.000Z",
    endsAt: "2026-11-30T15:00:00.000Z",
    scheduledDate: null,
    parentActivityId: null,
    tagId: null,
    colorKey: null,
    linkedCount: 0,
    ...changes,
  };
}

/** Task from 10:00 to 10:30 inside the block. */
export function reservationFixture(
  changes: Partial<ScheduleReservation> = {},
): ScheduleReservation {
  const block = activityFixture();
  return {
    id: "reservation",
    revision: 0,
    todoId: "task",
    todoRevision: 2,
    title: "Review",
    completed: false,
    startsAt: "2026-11-30T13:00:00.000Z",
    endsAt: "2026-11-30T13:30:00.000Z",
    parentActivityId: block.id,
    colorKey: null,
    ...changes,
  };
}

export function todoFixture(changes: Partial<TodoItem> = {}): TodoItem {
  return {
    id: "task",
    listId: "list",
    title: "Review",
    revision: 7,
    estimatedMinutes: null,
    completedAt: null,
    ...changes,
  };
}

export function listFixture(changes: Partial<TodoList> = {}): TodoList {
  return {
    id: "list",
    name: "Work",
    colorKey: null,
    revision: 0,
    systemKey: null,
    incompleteCount: 0,
    ...changes,
  };
}

export function patchFixture(changes: Partial<SchedulePatch> = {}): SchedulePatch {
  return {
    groups: [],
    removedGroupIds: [],
    todos: [],
    removedTodoIds: [],
    tags: [],
    ...changes,
  };
}
