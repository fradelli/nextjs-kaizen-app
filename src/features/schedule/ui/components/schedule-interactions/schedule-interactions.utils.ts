import type { ScheduleRange } from "../../../application/schedule-range";
import type { ScheduleCommandInput } from "../../../application/schedule-command";
import { reservationPreview } from "../../../domain/reservation-preview";
import { toInstant } from "../../schedule-format";
import type { ScheduleActivity } from "../schedule-workspace/schedule-workspace.types";
import type { ScheduleIntent, SchedulePreviewStore } from "./schedule-interactions.types";

export const instantMinute = (instant: string) => Date.parse(instant) / 60000;
export const minuteInstant = (minute: number) => new Date(minute * 60000).toISOString();
export const dayMinute = (date: string) => instantMinute(toInstant(date, "00:00"));
export const snapMinute = (minute: number) => Math.round(minute / 15) * 15;

/** Tasks and activities linked to a block, wherever they are. */
function itemsInside(parentId: string, range: ScheduleRange) {
  return [
    ...range.reservations.filter((row) => row.parentActivityId === parentId),
    ...range.activities.flatMap((row) =>
      row.parentActivityId === parentId && row.startsAt && row.endsAt
        ? [{ id: row.id, startsAt: row.startsAt, endsAt: row.endsAt }]
        : [],
    ),
  ];
}

/** Whether an activity can be linked to a block: one level, and only with no items of its own. */
export function canEnter(activity: ScheduleActivity, block: ScheduleActivity) {
  return (
    activity.id !== block.id &&
    activity.linkedCount === 0 &&
    !block.parentActivityId &&
    !!activity.startsAt &&
    !!activity.endsAt &&
    !!block.startsAt &&
    !!block.endsAt &&
    instantMinute(activity.endsAt) - instantMinute(activity.startsAt) <=
      instantMinute(block.endsAt) - instantMinute(block.startsAt)
  );
}

export function validateIntent(intent: ScheduleIntent, range: ScheduleRange): ScheduleIntent {
  if (intent.kind === "group") return intent;
  if (
    !Number.isFinite(intent.start) ||
    !Number.isFinite(intent.end) ||
    intent.end <= intent.start ||
    intent.start % 15 ||
    intent.end % 15
  )
    return { ...intent, error: "invalid" };
  if (
    intent.kind === "resize" &&
    intent.activity &&
    itemsInside(intent.activity.id, range).some(
      (row) =>
        instantMinute(row.startsAt) >= instantMinute(intent.activity!.startsAt!) &&
        instantMinute(row.endsAt) <= instantMinute(intent.activity!.endsAt!) &&
        (instantMinute(row.startsAt) < intent.start || instantMinute(row.endsAt) > intent.end),
    )
  )
    return { ...intent, error: "invalid" };
  if (intent.kind === "move" && intent.parent) {
    const parent = intent.parent;
    if (
      intent.start < instantMinute(parent.startsAt!) ||
      intent.end > instantMinute(parent.endsAt!)
    )
      return { ...intent, error: "invalid" };
    const occupied = itemsInside(parent.id, range).some(
      (row) =>
        row.id !== intent.activity!.id &&
        instantMinute(row.startsAt) < intent.end &&
        instantMinute(row.endsAt) > intent.start,
    );
    return { ...intent, error: occupied ? "occupied" : undefined };
  }
  if (intent.kind === "reserve" && intent.parent) {
    const parent = intent.parent;
    const result = reservationPreview(
      new Date(intent.start * 60000),
      intent.todo!.estimatedMinutes,
      new Date(parent.startsAt!),
      new Date(parent.endsAt!),
      itemsInside(parent.id, range).map((row) => ({
        start: new Date(row.startsAt),
        end: new Date(row.endsAt),
      })),
    );
    if (result.error)
      return { ...intent, error: result.error === "occupied" ? "occupied" : "invalid" };
    return { ...intent, end: instantMinute(result.end.toISOString()), error: undefined };
  }
  return { ...intent, error: undefined };
}
export function isUnchanged(intent: ScheduleIntent) {
  if (intent.kind === "group") return intent.todo?.listId === intent.listId;
  return (
    (intent.kind === "move" || intent.kind === "resize") &&
    !!intent.activity?.startsAt &&
    !!intent.activity.endsAt &&
    instantMinute(intent.activity.startsAt) === intent.start &&
    instantMinute(intent.activity.endsAt) === intent.end &&
    (intent.kind === "resize" || (intent.parent?.id ?? null) === intent.activity.parentActivityId)
  );
}
export function isDurationChanged(intent: ScheduleIntent) {
  return (
    !!intent.activity?.startsAt &&
    !!intent.activity.endsAt &&
    intent.end - intent.start !==
      instantMinute(intent.activity.endsAt) - instantMinute(intent.activity.startsAt)
  );
}
/**
 * Interval after an arrow: alone it moves, with Shift it takes the end, and with Alt and Shift the
 * start, in the direction of the arrow. An edge never crosses the other one.
 */
export function stepInterval(
  { start, end }: { start: number; end: number },
  { key, shiftKey, altKey }: { key: string; shiftKey: boolean; altKey: boolean },
) {
  const step = { ArrowUp: -15, ArrowDown: 15, ArrowLeft: -1440, ArrowRight: 1440 }[key] ?? 0;
  if (!shiftKey) return { start: start + step, end: end + step };
  if (Math.abs(step) !== 15) return { start, end };
  return altKey
    ? { start: Math.min(start + step, end - 15), end }
    : { start, end: Math.max(end + step, start + 15) };
}
/** Only moving an activity with linked items needs a decision; every other gesture is saved on drop. */
export function needsLinkedDecision(intent: ScheduleIntent) {
  return intent.kind === "move" && !!intent.activity && intent.activity.linkedCount > 0;
}
export function intentCommand(
  intent: ScheduleIntent,
  policy: "keep" | "shift",
): ScheduleCommandInput {
  const activity = intent.activity!;
  const todo = intent.todo!;
  if (intent.kind === "move" && !needsLinkedDecision(intent))
    return {
      kind: "place_activity",
      activityId: activity.id,
      expectedRevision: activity.revision,
      startsAt: minuteInstant(intent.start),
      ...(isDurationChanged(intent) ? { endsAt: minuteInstant(intent.end) } : {}),
      parent: intent.parent
        ? { activityId: intent.parent.id, expectedRevision: intent.parent.revision }
        : null,
    };
  if (intent.kind === "move")
    return {
      kind: "move_activity",
      activityId: activity.id,
      expectedRevision: activity.revision,
      startsAt: minuteInstant(intent.start),
      policy,
    };
  if (intent.kind === "resize")
    return {
      kind: "resize_activity",
      activityId: activity.id,
      expectedRevision: activity.revision,
      startsAt: minuteInstant(intent.start),
      endsAt: minuteInstant(intent.end),
    };
  if (intent.kind === "group")
    return {
      kind: "change_list",
      todoId: todo.id,
      expectedRevision: todo.revision,
      listId: intent.listId!,
    };
  if (intent.kind === "reserve")
    return intent.parent
      ? {
          kind: "reserve",
          todoId: todo.id,
          expectedRevision: todo.revision,
          parentActivityId: intent.parent.id,
          expectedParentRevision: intent.parent.revision,
          startsAt: minuteInstant(intent.start),
        }
      : {
          kind: "reserve_new",
          todoId: todo.id,
          expectedRevision: todo.revision,
          startsAt: minuteInstant(intent.start),
        };
  throw new Error("Creation uses the activity editor");
}
export function createSchedulePreview(): SchedulePreviewStore {
  let value: ScheduleIntent | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next) {
      if (JSON.stringify(value) === JSON.stringify(next)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
  };
}
