import type { ScheduleRange } from "../../../../application/schedule-range";
import { canEnter, isTimed, type TimedActivity } from "../../../schedule-intent";
import { isInside } from "../../../schedule-layout";
import {
  containsInterval,
  instantInterval,
  intervalInstants,
  minutesPerDay,
  snapMinutes,
  type Interval,
} from "../../../schedule-minutes";
import { blocksBeside, dayColumnOf } from "./grid-geometry";
import type { Placement } from "./schedule-gesture.types";

export type ArrowPress = Pick<KeyboardEvent, "key" | "shiftKey" | "altKey">;

const arrowMinutes: Record<string, number> = {
  ArrowUp: -snapMinutes,
  ArrowDown: snapMinutes,
  ArrowLeft: -minutesPerDay,
  ArrowRight: minutesPerDay,
};

export const isArrow = (key: string) => key in arrowMinutes;

/** Placement of an activity before any arrow. */
export function savedPlacement(activity: TimedActivity, range: ScheduleRange): Placement {
  const block = range.activities.find((row) => row.id === activity.parentActivityId);
  return {
    ...instantInterval(activity),
    parent: block && isTimed(block) && isInside(activity, block) ? block : undefined,
  };
}

/** Placement after an arrow. Shift with a horizontal arrow enters the block on that side or leaves. */
export function stepPlacement(
  activity: TimedActivity,
  placement: Placement,
  press: ArrowPress,
  range: ScheduleRange,
): Placement {
  if (press.shiftKey && isHorizontal(press.key))
    return {
      ...placement,
      parent: placement.parent
        ? undefined
        : blockBeside(activity, placement, press.key === "ArrowLeft" ? -1 : 1, range),
    };
  const next = stepInterval(placement, press);
  if (!press.shiftKey && !dayColumnOf(next.start)) return placement;
  const { parent } = placement;
  const fits = parent && containsInterval(instantInterval(parent), next);
  return { ...next, parent: fits ? parent : undefined };
}

/**
 * Interval after an arrow: alone it moves, with Shift it takes the end, and with Alt and Shift the
 * start, in the direction of the arrow. An edge never crosses the other one.
 */
export function stepInterval({ start, end }: Interval, press: ArrowPress): Interval {
  const step = arrowMinutes[press.key] ?? 0;
  if (!press.shiftKey) return { start: start + step, end: end + step };
  if (isHorizontal(press.key)) return { start, end };
  return press.altKey
    ? { start: Math.min(start + step, end - snapMinutes), end }
    : { start, end: Math.max(end + step, start + snapMinutes) };
}

/** Nearest block drawn on that side that can receive the activity at its time. */
function blockBeside(
  activity: TimedActivity,
  { start, end }: Interval,
  side: -1 | 1,
  range: ScheduleRange,
) {
  const column = dayColumnOf(start);
  if (!column) return undefined;
  const placed = { ...activity, ...intervalInstants({ start, end }) };
  return blocksBeside(column, activity.id, side)
    .map((id) => range.activities.find((row) => row.id === id))
    .find(
      (block): block is TimedActivity =>
        !!block && isTimed(block) && canEnter(placed, block) && isInside(placed, block),
    );
}

function isHorizontal(key: string) {
  return key === "ArrowLeft" || key === "ArrowRight";
}
