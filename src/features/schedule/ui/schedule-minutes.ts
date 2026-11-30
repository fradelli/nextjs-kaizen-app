import { toInstant } from "./schedule-format";

// Gestures and layout count in minutes since the epoch; instants stay in the data contracts.
export const minutesPerDay = 1440;
export const snapMinutes = 15;

export type Interval = { start: number; end: number };

export const instantMinute = (instant: string) => Date.parse(instant) / 60000;
const minuteInstant = (minute: number) => new Date(minute * 60000).toISOString();
export const dayMinute = (date: string) => instantMinute(toInstant(date, "00:00"));
export const snapMinute = (minute: number) => Math.round(minute / snapMinutes) * snapMinutes;

/** Minute of the day as HH:MM. */
export function clockTime(minute: number) {
  return [Math.floor(minute / 60), minute % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function instantInterval(row: { startsAt: string; endsAt: string }): Interval {
  return { start: instantMinute(row.startsAt), end: instantMinute(row.endsAt) };
}
export function intervalInstants({ start, end }: Interval) {
  return { startsAt: minuteInstant(start), endsAt: minuteInstant(end) };
}
export const duration = ({ start, end }: Interval) => end - start;
export const containsInterval = (outer: Interval, inner: Interval) =>
  inner.start >= outer.start && inner.end <= outer.end;
export const overlapsInterval = (one: Interval, other: Interval) =>
  one.start < other.end && one.end > other.start;

export function dayInterval(date: string): Interval {
  const start = dayMinute(date);
  return { start, end: start + minutesPerDay };
}
