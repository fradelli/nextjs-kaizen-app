import "server-only";
import { civilDay } from "../domain/schedule-time";
import type { PrismaClient } from "@/generated/prisma/client";
import type { ScheduleRange } from "../application/schedule-range";
import { mergeRanges } from "../application/schedule-range.utils";
import type {
  ScheduleCalendarPatch,
  ScheduleCommand,
  SchedulePatch,
  ScheduleSaved,
} from "../application/schedule-command";
import { readScheduleRange } from "./read-schedule-range";
import { tagSelect, todoListSelect, toTodoItem, toTodoList } from "./todo-projection";

type Change = Pick<ScheduleSaved, "id" | "affectedDates" | "affectedGroupIds" | "affectedTodoIds">;
type Kinds = readonly ScheduleCommand["kind"][];

const todoKinds: Kinds = ["create_todo", "update_todo", "complete", "change_list"];
const listKinds: Kinds = ["create_list", "update_list", "delete_list"];
const tagKinds: Kinds = ["create_tag", "update_tag"];
/** The page shows the new title and checkbox on scheduled tasks without reading their days. */
const calendarNeutralKinds: Kinds = ["complete", "update_todo"];

/** Rows that the page needs after a command, from the saved data. */
export async function readScheduleMutationPatch(
  db: PrismaClient,
  workspaceId: string,
  command: ScheduleCommand,
  change: Change,
  cachedDates: readonly string[],
  { refreshCalendar = false } = {},
): Promise<SchedulePatch> {
  // The deletion of an empty group is already the complete change.
  if (!refreshCalendar && deletesEmptyGroup(command, change))
    return { ...emptyPatch(), removedGroupIds: [change.id] };

  const todoIds = new Set(change.affectedTodoIds);
  if (todoKinds.includes(command.kind)) todoIds.add(change.id);
  const todos = todoIds.size
    ? await db.todo.findMany({ where: { workspaceId, id: { in: [...todoIds] } } })
    : [];
  const groupIds = new Set(change.affectedGroupIds);
  if (listKinds.includes(command.kind)) groupIds.add(change.id);
  todos.forEach((todo) => groupIds.add(todo.listId));
  const groups = groupIds.size
    ? await db.todoList.findMany({
        where: { workspaceId, id: { in: [...groupIds] }, archivedAt: null },
        select: todoListSelect,
      })
    : [];
  const tags = tagKinds.includes(command.kind)
    ? await db.agendaTag.findMany({
        where: { workspaceId, id: change.id, archivedAt: null },
        select: tagSelect,
      })
    : [];
  const changesCalendar = refreshCalendar || !calendarNeutralKinds.includes(command.kind);
  return {
    groups: groups.map(toTodoList),
    removedGroupIds: [...groupIds].filter((id) => !groups.some((group) => group.id === id)),
    todos: todos.filter((todo) => !todo.archivedAt).map(toTodoItem),
    removedTodoIds: todos.filter((todo) => todo.archivedAt).map((todo) => todo.id),
    tags,
    calendar:
      changesCalendar && change.affectedDates.length > 0
        ? await readCalendar(db, workspaceId, change.affectedDates, cachedDates)
        : undefined,
  };
}

function emptyPatch(): SchedulePatch {
  return { groups: [], removedGroupIds: [], todos: [], removedTodoIds: [], tags: [] };
}

function deletesEmptyGroup(command: ScheduleCommand, change: Change) {
  return (
    command.kind === "delete_list" &&
    change.affectedTodoIds?.length === 0 &&
    change.affectedGroupIds?.length === 1 &&
    change.affectedGroupIds[0] === change.id &&
    change.affectedDates.length === 0
  );
}

async function readCalendar(
  db: PrismaClient,
  workspaceId: string,
  affectedDates: readonly string[],
  cachedDates: readonly string[],
): Promise<ScheduleCalendarPatch> {
  const dates = [...new Set(affectedDates)].sort();
  const refreshedDates = dates.filter((date) => cachedDates.includes(date));
  const ranges: ScheduleRange[] = [];
  for (const { start, end } of adjacentDays(refreshedDates))
    ranges.push(await readScheduleRange(db, workspaceId, start, end));
  return { dates, refreshedDates, range: mergeRanges(ranges) };
}

/** One interval per run of adjacent days, instead of one that spans distant months. */
function adjacentDays(dates: readonly string[]) {
  const intervals: { start: Date; end: Date }[] = [];
  for (const day of dates.map(civilDay)) {
    const last = intervals.at(-1);
    if (last && last.end.getTime() === day.start.getTime()) last.end = day.end;
    else intervals.push(day);
  }
  return intervals;
}
