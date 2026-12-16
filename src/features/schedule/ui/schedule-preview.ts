import type { ScheduleRange, ScheduleActivity } from "../application/schedule-range";
import type {
  MoveIntent,
  ReservationIntent,
  ReserveIntent,
  ResizeIntent,
  ScheduleIntent,
} from "./schedule-intent";
import { isInside } from "./schedule-layout";
import {
  dayInterval,
  instantInterval,
  intervalInstants,
  overlapsInterval,
  type Interval,
} from "./schedule-minutes";

export type PreviewItem = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  colorKey: string | null;
  /** Only tasks have a checkbox. */
  completed?: boolean;
};
export type SchedulePreview = {
  schedule: ScheduleRange;
  /**
   * Activity or task drawn by the preview card, activity resized in place, or block that receives
   * `item`.
   */
  activityId: string;
  mode: "card" | "resize" | "inside";
  item?: PreviewItem;
  /** Saved activity or task that is hidden while the preview takes its place. */
  carriedId?: string;
};

export const previewActivityId = "schedule-preview";

/** Whether a day looks different while the intent is previewed. */
export function previewsDay(intent: ScheduleIntent | null, date: string) {
  if (!intent || intent.kind === "group") return false;
  const day = dayInterval(date);
  if (overlapsInterval(intent, day)) return true;
  const held =
    "activity" in intent ? intent.activity : "reservation" in intent ? intent.reservation : null;
  return held !== null && overlapsInterval(instantInterval(held), day);
}

/**
 * Applies the intent to the schedule of a day, so that the grid places the preview with the layout
 * it uses for saved activities. Linked items keep their times, as the default of the move decision.
 */
export function previewSchedule(
  date: string,
  schedule: ScheduleRange | undefined,
  intent: ScheduleIntent,
  newActivityTitle: string,
): SchedulePreview | null {
  if (intent.kind === "group" || intent.error || !previewsDay(intent, date)) return null;
  const base = schedule ?? { activities: [], reservations: [] };
  switch (intent.kind) {
    case "create":
      return newBlockPreview(date, base, intent, newActivityTitle);
    case "reserve":
      return reservePreview(date, base, intent);
    case "move":
    case "resize":
      return activityPreview(date, base, intent);
    case "reservation":
      return reservationPreview(date, base, intent);
  }
}

function newBlockPreview(
  date: string,
  base: ScheduleRange,
  interval: Interval,
  title: string,
): SchedulePreview {
  const activity: ScheduleActivity = {
    id: previewActivityId,
    revision: 0,
    title,
    ...intervalInstants(interval),
    scheduledDate: null,
    parentActivityId: null,
    colorKey: null,
    tagId: null,
    linkedCount: 0,
  };
  return {
    schedule: withActivity(date, base, activity, interval),
    activityId: activity.id,
    mode: "card",
  };
}

function reservePreview(date: string, base: ScheduleRange, intent: ReserveIntent): SchedulePreview {
  const item: PreviewItem = {
    id: previewActivityId,
    title: intent.todo.title,
    completed: intent.todo.completedAt !== null,
    ...intervalInstants(intent),
    colorKey: intent.parent?.colorKey ?? null,
  };
  return intent.parent
    ? { schedule: base, activityId: intent.parent.id, mode: "inside", item }
    : { ...newBlockPreview(date, base, intent, intent.newBlockTitle), item };
}

function activityPreview(
  date: string,
  base: ScheduleRange,
  intent: MoveIntent | ResizeIntent,
): SchedulePreview {
  const block = receivingBlock(base, intent);
  const activity = {
    ...intent.activity,
    ...intervalInstants(intent),
    parentActivityId: block?.id ?? null,
  };
  const schedule = withActivity(date, base, activity, intent);
  if (block)
    return {
      schedule,
      activityId: block.id,
      mode: "inside",
      item: {
        id: activity.id,
        title: activity.title,
        startsAt: activity.startsAt,
        endsAt: activity.endsAt,
        colorKey: activity.colorKey,
      },
      carriedId: activity.id,
    };
  return intent.kind === "resize" && !intent.activity.parentActivityId
    ? { schedule, activityId: activity.id, mode: "resize" }
    : { schedule, activityId: activity.id, mode: "card", carriedId: activity.id };
}

/** The task inside its new block, or on its own at its new time. */
function reservationPreview(
  date: string,
  base: ScheduleRange,
  intent: ReservationIntent,
): SchedulePreview {
  const { reservation, parent } = intent;
  const moved = {
    ...reservation,
    ...intervalInstants(intent),
    parentActivityId: parent?.id ?? null,
  };
  const others = base.reservations.filter((row) => row.id !== reservation.id);
  const schedule = {
    ...base,
    reservations: overlapsInterval(intent, dayInterval(date)) ? [...others, moved] : others,
  };
  if (!parent) return { schedule, activityId: moved.id, mode: "card", carriedId: moved.id };
  const item: PreviewItem = {
    id: moved.id,
    title: moved.title,
    startsAt: moved.startsAt,
    endsAt: moved.endsAt,
    colorKey: parent.id === reservation.parentActivityId ? moved.colorKey : parent.colorKey,
    completed: moved.completed,
  };
  return { schedule, activityId: parent.id, mode: "inside", item, carriedId: moved.id };
}

/** A resized activity keeps its block while it still fits in it. */
function receivingBlock(base: ScheduleRange, intent: MoveIntent | ResizeIntent) {
  if (intent.kind === "move") return intent.parent;
  const block = base.activities.find((row) => row.id === intent.activity.parentActivityId);
  return isInside(intervalInstants(intent), block) ? block : undefined;
}

function withActivity(
  date: string,
  base: ScheduleRange,
  activity: ScheduleActivity,
  interval: Interval,
): ScheduleRange {
  const others = base.activities.filter((row) => row.id !== activity.id);
  return {
    ...base,
    activities: overlapsInterval(interval, dayInterval(date)) ? [...others, activity] : others,
  };
}
