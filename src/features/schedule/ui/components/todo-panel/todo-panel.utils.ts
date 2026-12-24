import { localParts } from "../../schedule-format";
import { dayInterval, instantMinute, intervalInstants, snapMinutes } from "../../schedule-minutes";
import type { ActivityEditor } from "../schedule-workspace/schedule-workspace.types";

// The same duration that the form suggests without an interval.
const newActivityMinutes = 60;

/** Next quarter hour of today, or the first visible date with the default time of the form. */
export function newActivityEditor(visibleDates: readonly string[], now: Date): ActivityEditor {
  const today = localParts(now.toISOString()).date;
  if (!visibleDates.includes(today))
    return { kind: "activity", date: visibleDates[0] ?? today, fromPanel: true };
  const minute = Math.floor(instantMinute(now.toISOString()));
  // The last quarter hour has no next one in the same day.
  const start = Math.min(
    Math.ceil(minute / snapMinutes) * snapMinutes,
    dayInterval(today).end - snapMinutes,
  );
  const { startsAt, endsAt } = intervalInstants({ start, end: start + newActivityMinutes });
  const end = localParts(endsAt);
  return {
    kind: "activity",
    date: today,
    start: localParts(startsAt).time,
    end: end.time,
    endDate: end.date,
    fromPanel: true,
  };
}
