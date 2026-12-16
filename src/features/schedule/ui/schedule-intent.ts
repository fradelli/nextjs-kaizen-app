import type {
  ScheduleActivity,
  ScheduleRange,
  ScheduleReservation,
} from "../application/schedule-range";
import type { TodoItem } from "../application/todo-list-page";
import { reservationPreview } from "../domain/reservation-preview";
import {
  containsInterval,
  duration,
  instantInterval,
  instantMinute,
  intervalInstants,
  overlapsInterval,
  snapMinutes,
  type Interval,
} from "./schedule-minutes";

export type TimedActivity = ScheduleActivity & { startsAt: string; endsAt: string };

type Outcome = { error?: "invalid" | "occupied" };
export type CreateIntent = Interval & Outcome & { kind: "create" };
export type MoveIntent = Interval &
  Outcome & {
    kind: "move";
    activity: TimedActivity;
    /** Block that receives the activity; without it the activity is independent. */
    parent?: TimedActivity;
  };
export type ResizeIntent = Interval & Outcome & { kind: "resize"; activity: TimedActivity };
export type ReserveIntent = Interval &
  Outcome & {
    kind: "reserve";
    todo: TodoItem;
    /** Block that receives the task; without it a new one is created. */
    parent?: TimedActivity;
    newBlockTitle: string;
  };
/** Moves or resizes one reservation; its task and the other reservations keep their data. */
export type ReservationIntent = Interval &
  Outcome & {
    kind: "reservation";
    reservation: ScheduleReservation;
    /** Block that receives the task; without it the task is independent. */
    parent?: TimedActivity;
  };
type GroupIntent = { kind: "group"; todo: TodoItem; listId: string };
/** Intents that change the calendar. */
export type IntervalIntent =
  CreateIntent | MoveIntent | ResizeIntent | ReserveIntent | ReservationIntent;
export type ScheduleIntent = IntervalIntent | GroupIntent;

export function isTimed(activity: ScheduleActivity): activity is TimedActivity {
  return activity.startsAt !== null && activity.endsAt !== null;
}

/** Links have one level: only an activity with no items enters a block that is not inside another. */
export function canEnter(activity: TimedActivity, block: TimedActivity) {
  return (
    activity.id !== block.id &&
    activity.linkedCount === 0 &&
    canReceive(instantInterval(activity), block)
  );
}

/** An item enters a block that is not inside another, when the block is long enough for it. */
export function canReceive(interval: Interval, block: TimedActivity) {
  return !block.parentActivityId && duration(interval) <= duration(instantInterval(block));
}

/**
 * Block that keeps a reservation at a new interval, by its edges, or where it is drawn now. As with
 * activities, a task that no longer fits its block becomes independent.
 */
export function reservationParent(
  reservation: ScheduleReservation,
  interval: Interval,
  range: ScheduleRange,
) {
  const block = range.activities.find((row) => row.id === reservation.parentActivityId);
  return block && isTimed(block) && containsInterval(instantInterval(block), interval)
    ? block
    : undefined;
}

export function validateIntent(intent: IntervalIntent, range: ScheduleRange): IntervalIntent {
  if (!isSnapped(intent)) return { ...intent, error: "invalid" };
  switch (intent.kind) {
    case "create":
      return { ...intent, error: undefined };
    case "move":
      return {
        ...intent,
        error: intent.parent && blockError(intent, intent.activity.id, intent.parent, range),
      };
    case "reservation":
      return validateReservation(intent, range);
    case "resize":
      return { ...intent, error: resizeError(intent, range) };
    case "reserve":
      return intent.parent
        ? fitTask(intent, intent.parent, range)
        : { ...intent, error: undefined };
  }
}

export function validateReservation(
  intent: ReservationIntent,
  range: ScheduleRange,
): ReservationIntent {
  if (!isSnapped(intent)) return { ...intent, error: "invalid" };
  const { parent, reservation } = intent;
  return { ...intent, error: parent && blockError(intent, reservation.id, parent, range) };
}

export function isUnchanged(intent: ScheduleIntent) {
  switch (intent.kind) {
    case "group":
      return intent.todo.listId === intent.listId;
    case "move":
      return (
        isSameInterval(intent, intent.activity) &&
        (intent.parent?.id ?? null) === intent.activity.parentActivityId
      );
    case "resize":
      return isSameInterval(intent, intent.activity);
    case "reservation":
      // Dropping a task at its own time keeps it as it is, even outside a block.
      return (
        isSameInterval(intent, intent.reservation) &&
        (!intent.parent || intent.parent.id === intent.reservation.parentActivityId)
      );
    default:
      return false;
  }
}

export function isDurationChanged({ activity, ...intent }: MoveIntent) {
  return duration(intent) !== duration(instantInterval(activity));
}

/** Only moving an activity with linked items needs a decision; other gestures are saved on drop. */
export function needsLinkedDecision(intent: ScheduleIntent): intent is MoveIntent {
  return intent.kind === "move" && intent.activity.linkedCount > 0;
}

function isSnapped({ start, end }: Interval) {
  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    end > start &&
    start % snapMinutes === 0 &&
    end % snapMinutes === 0
  );
}

function isSameInterval(interval: Interval, row: { startsAt: string; endsAt: string }) {
  const saved = instantInterval(row);
  return interval.start === saved.start && interval.end === saved.end;
}

/** Tasks and activities linked to a block, wherever they are. */
function linkedItems(blockId: string, range: ScheduleRange) {
  return [...range.reservations, ...range.activities.filter(isTimed)]
    .filter((row) => row.parentActivityId === blockId)
    .map((row) => ({ id: row.id, ...instantInterval(row) }));
}

function blockError(
  interval: Interval,
  itemId: string,
  block: TimedActivity,
  range: ScheduleRange,
) {
  if (!containsInterval(instantInterval(block), interval)) return "invalid";
  const occupied = linkedItems(block.id, range).some(
    (item) => item.id !== itemId && overlapsInterval(item, interval),
  );
  return occupied ? "occupied" : undefined;
}

function resizeError(intent: ResizeIntent, range: ScheduleRange) {
  const saved = instantInterval(intent.activity);
  const cutsItem = linkedItems(intent.activity.id, range).some(
    (item) => containsInterval(saved, item) && !containsInterval(intent, item),
  );
  if (cutsItem) return "invalid";
  const block = range.activities.find((row) => row.id === intent.activity.parentActivityId);
  // Beyond its block the activity becomes independent, where overlaps are free.
  const staysInside = block && isTimed(block) && containsInterval(instantInterval(block), intent);
  return staysInside ? blockError(intent, intent.activity.id, block, range) : undefined;
}

/** A task takes the free time of its block from the chosen start. */
function fitTask(intent: ReserveIntent, block: TimedActivity, range: ScheduleRange): ReserveIntent {
  const result = reservationPreview(
    new Date(intervalInstants(intent).startsAt),
    intent.todo.estimatedMinutes,
    new Date(block.startsAt),
    new Date(block.endsAt),
    linkedItems(block.id, range).map((item) => {
      const { startsAt, endsAt } = intervalInstants(item);
      return { start: new Date(startsAt), end: new Date(endsAt) };
    }),
  );
  if (result.error)
    return { ...intent, error: result.error === "occupied" ? "occupied" : "invalid" };
  return { ...intent, end: instantMinute(result.end.toISOString()), error: undefined };
}
