import type { ScheduleRange } from "../../../../application/schedule-range";
import { defaultTaskMinutes } from "../../../../domain/reservation-preview";
import {
  canEnter,
  canReceive,
  isDurationChanged,
  isTimed,
  reservationParent,
  validateIntent,
  type IntervalIntent,
  type MoveIntent,
  type ScheduleIntent,
  type TimedActivity,
} from "../../../schedule-intent";
import { duration, instantInterval, snapMinutes } from "../../../schedule-minutes";
import { blockAt, groupAt, timeAt } from "./grid-geometry";
import type { Gesture, GestureSources, Placement } from "./schedule-gesture.types";

type GestureOf<Kind extends Gesture["kind"]> = Extract<Gesture, { kind: Kind }>;

/** What the gesture would change if it ended now. */
export function readGesture(gesture: Gesture, sources: GestureSources): ScheduleIntent | null {
  if (gesture.kind === "schedule") {
    const listId = groupAt(gesture.point);
    if (listId) return { kind: "group", todo: gesture.todo, listId };
  }
  const intent = readInterval(gesture, sources);
  return intent && validateIntent(intent, sources.range);
}

function readInterval(gesture: Gesture, sources: GestureSources): IntervalIntent | null {
  if (gesture.kind === "place") return placeIntent(gesture.activity, gesture.placement);
  const target = timeAt(gesture.point);
  if (!target) return null;
  switch (gesture.kind) {
    case "select":
      return selectIntent(gesture, target.minute);
    case "resize":
      return {
        kind: "resize",
        activity: gesture.activity,
        ...instantInterval(gesture.activity),
        [gesture.edge]: target.minute,
      };
    case "move":
      return moveIntent(gesture, target, sources.range);
    case "reservation-move":
      return reservationMoveIntent(gesture, target, sources.range);
    case "reservation-resize": {
      const interval = {
        ...instantInterval(gesture.reservation),
        [gesture.edge]: target.minute,
      };
      return {
        kind: "reservation",
        reservation: gesture.reservation,
        parent: reservationParent(gesture.reservation, interval, sources.range),
        ...interval,
      };
    }
    case "schedule":
      return {
        kind: "reserve",
        todo: gesture.todo,
        parent: findBlock(blockAt(target.column, gesture.point)?.id, sources.range),
        newBlockTitle: sources.newBlockTitle(gesture.todo),
        start: target.minute,
        end: target.minute + (gesture.todo.estimatedMinutes ?? defaultTaskMinutes),
      };
  }
}

function selectIntent({ anchor }: GestureOf<"select">, minute: number): IntervalIntent {
  const start = Math.min(anchor, minute);
  return { kind: "create", start, end: Math.max(start + snapMinutes, anchor, minute) };
}

function moveIntent(
  { activity, point, grip }: GestureOf<"move">,
  { column, minute }: { column: HTMLElement; minute: number },
  range: ScheduleRange,
): IntervalIntent {
  const start = minute - grip;
  const target = blockAt(column, point, activity.id);
  const block = target?.isSideStrip ? undefined : findBlock(target?.id, range);
  return {
    kind: "move",
    activity,
    parent: block && canEnter(activity, block) ? block : undefined,
    start,
    end: start + duration(instantInterval(activity)),
  };
}

/** A task dropped on a block enters it; on its side strip or on free time it is independent. */
function reservationMoveIntent(
  { reservation, point, grip }: GestureOf<"reservation-move">,
  { column, minute }: { column: HTMLElement; minute: number },
  range: ScheduleRange,
): IntervalIntent {
  const start = minute - grip;
  const interval = { start, end: start + duration(instantInterval(reservation)) };
  const target = blockAt(column, point, reservation.id);
  const block = target?.isSideStrip ? undefined : findBlock(target?.id, range);
  return {
    kind: "reservation",
    reservation,
    parent: block && canReceive(interval, block) ? block : undefined,
    ...interval,
  };
}

function placeIntent(activity: TimedActivity, placement: Placement): IntervalIntent {
  const intent: MoveIntent = { kind: "move", activity, ...placement };
  // Linked items keep their times when the duration changes, as with the edges.
  return activity.linkedCount > 0 && isDurationChanged(intent)
    ? { kind: "resize", activity, start: placement.start, end: placement.end }
    : intent;
}

function findBlock(id: string | undefined, range: ScheduleRange) {
  const block = range.activities.find((row) => row.id === id);
  return block && isTimed(block) ? block : undefined;
}
