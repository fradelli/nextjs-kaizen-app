import { civilDay } from "../domain/schedule-time";
import type { ScheduleRange } from "./schedule-range";

export function scheduleForDate(range: ScheduleRange, date: string): ScheduleRange {
  const day = civilDay(date);
  const start = day.start.toISOString();
  const end = day.end.toISOString();
  return {
    activities: range.activities.filter(
      (row) =>
        row.scheduledDate === date ||
        Boolean(row.startsAt && row.endsAt && row.startsAt < end && row.endsAt > start),
    ),
    reservations: range.reservations.filter((row) => row.startsAt < end && row.endsAt > start),
  };
}

/** Rows of several days, once each: an entry that crosses midnight belongs to more than one. */
export function mergeRanges(ranges: readonly ScheduleRange[]): ScheduleRange {
  return {
    activities: uniqueById(ranges.flatMap((range) => range.activities)),
    reservations: uniqueById(ranges.flatMap((range) => range.reservations)),
  };
}

function uniqueById<Row extends { id: string }>(rows: readonly Row[]) {
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}
