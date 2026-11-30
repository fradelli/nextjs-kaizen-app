import type { ScheduleRange } from "../application/schedule-range";
import { isInside } from "./schedule-layout";
import type { ScheduleIntent } from "./components/schedule-interactions/schedule-interactions.types";
import {
  dayMinute,
  instantMinute,
  minuteInstant,
} from "./components/schedule-interactions/schedule-interactions.utils";

type Activity = ScheduleRange["activities"][number];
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
  /** Activity drawn by the preview card, or resized in place. */
  activityId: string;
  mode: "card" | "resize" | "inside";
  /** Task or activity shown inside `activityId`. */
  item?: PreviewItem;
  /** Saved activity that is hidden while the preview takes its place. */
  carriedId?: string;
};

export const previewActivityId = "schedule-preview";

const onDay = (date: string, start: number, end: number) =>
  start < dayMinute(date) + 1440 && end > dayMinute(date);

/** Whether a day looks different while the intent is previewed. */
export function previewsDay(intent: ScheduleIntent | null, date: string) {
  if (!intent || intent.kind === "group") return false;
  if (onDay(date, intent.start, intent.end)) return true;
  const original = intent.activity;
  return (
    !!original?.startsAt &&
    !!original.endsAt &&
    onDay(date, instantMinute(original.startsAt), instantMinute(original.endsAt))
  );
}

const newActivity = (intent: ScheduleIntent, title: string): Activity => ({
  id: previewActivityId,
  revision: 0,
  title,
  startsAt: minuteInstant(intent.start),
  endsAt: minuteInstant(intent.end),
  scheduledDate: null,
  parentActivityId: null,
  colorKey: null,
  tagId: null,
  linkedCount: 0,
});

/**
 * Applies the intent to the schedule of a day, so that the grid places the preview with the layout
 * it uses for saved activities. Linked items keep their times, as the default of the move decision.
 */
export function previewSchedule(
  date: string,
  schedule: ScheduleRange | undefined,
  intent: ScheduleIntent,
  blockTitle: string,
): SchedulePreview | null {
  if (intent.kind === "group" || intent.error || !previewsDay(intent, date)) return null;
  const base = schedule ?? { activities: [], reservations: [] };
  const withActivity = (activity: Activity) => ({
    ...base,
    activities: [
      ...base.activities.filter((row) => row.id !== activity.id),
      ...(onDay(date, intent.start, intent.end) ? [activity] : []),
    ],
  });
  if (intent.kind === "reserve" && intent.todo) {
    const parent = intent.parent ?? newActivity(intent, blockTitle);
    const item: PreviewItem = {
      id: previewActivityId,
      title: intent.todo.title,
      completed: intent.todo.completedAt !== null,
      startsAt: minuteInstant(intent.start),
      endsAt: minuteInstant(intent.end),
      colorKey: parent.colorKey,
    };
    return intent.parent
      ? { schedule: base, activityId: parent.id, mode: "inside", item }
      : { schedule: withActivity(parent), activityId: parent.id, mode: "card", item };
  }
  if (intent.kind === "create") {
    const activity = newActivity(intent, blockTitle);
    return { schedule: withActivity(activity), activityId: activity.id, mode: "card" };
  }
  if (!intent.activity) return null;
  const startsAt = minuteInstant(intent.start);
  const endsAt = minuteInstant(intent.end);
  // A resized activity keeps its block while it still fits in it.
  const linked = base.activities.find((row) => row.id === intent.activity!.parentActivityId);
  const block =
    intent.kind === "move"
      ? intent.parent
      : isInside({ startsAt, endsAt }, linked)
        ? linked
        : undefined;
  const activity = {
    ...intent.activity,
    startsAt,
    endsAt,
    parentActivityId: block?.id ?? null,
  };
  const carriedId = intent.activity.id;
  if (block)
    return {
      schedule: withActivity(activity),
      activityId: block.id,
      mode: "inside",
      item: {
        id: activity.id,
        title: activity.title,
        startsAt,
        endsAt,
        colorKey: activity.colorKey,
      },
      carriedId,
    };
  return intent.kind === "resize" && !intent.activity.parentActivityId
    ? { schedule: withActivity(activity), activityId: carriedId, mode: "resize" }
    : { schedule: withActivity(activity), activityId: carriedId, mode: "card", carriedId };
}
