import { clipToDay, placeWithin } from "../../../../schedule-layout";
import type { ScheduleIntent } from "../../../../schedule-intent";
import { intervalInstants } from "../../../../schedule-minutes";

/** Marks where a gesture cannot end. Valid destinations are drawn as real cards. */
export function ScheduleInvalidInterval({
  intent,
  date,
}: {
  intent: ScheduleIntent;
  date: string;
}) {
  if (intent.kind === "group" || !intent.error) return null;
  const { startsAt, endsAt } = intervalInstants(intent);
  const clip = clipToDay(date, startsAt, endsAt);
  if (clip.end <= clip.start) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 z-20 bg-status-destructive/25"
      style={placeWithin(clip)}
    />
  );
}
