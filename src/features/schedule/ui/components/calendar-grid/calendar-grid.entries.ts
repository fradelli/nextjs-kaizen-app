import type { TrainingCalendarActivityDto } from "../../../../training/application/training-calendar-dto";
import type {
  ScheduleRange,
  ScheduleActivity,
  ScheduleReservation,
} from "@/features/schedule/application/schedule-range";
import { clipToDay, isInside, positionIntervals } from "@/features/schedule/ui/schedule-layout";
import { trainingActivityMinutes } from "@/features/training/ui/training-calendar";

/** Entry with its place among the entries that overlap it. */
export type CalendarGridEntry = ReturnType<typeof scheduleGridEntries>[number];
type Entry =
  | { kind: "training"; activity: TrainingCalendarActivityDto }
  | { kind: "activity"; activity: ScheduleActivity }
  | { kind: "reservation"; reservation: ScheduleReservation };

export function scheduleGridEntries(
  date: string,
  training: readonly TrainingCalendarActivityDto[],
  schedule?: ScheduleRange,
) {
  const entries: { item: Entry; id: string; start: number; end: number }[] = [];
  for (const activity of training) {
    const clip = trainingActivityMinutes(activity);
    if (clip) entries.push({ item: { kind: "training", activity }, id: activity.id, ...clip });
  }
  const parents = new Map(schedule?.activities.map((parent) => [parent.id, parent]));
  for (const activity of schedule?.activities ?? []) {
    if (
      activity.startsAt &&
      activity.endsAt &&
      !isInside(activity, parents.get(activity.parentActivityId ?? ""))
    )
      entries.push({
        item: { kind: "activity", activity },
        id: activity.id,
        ...clipToDay(date, activity.startsAt, activity.endsAt),
      });
  }
  for (const reservation of schedule?.reservations ?? []) {
    const parent = reservation.parentActivityId
      ? parents.get(reservation.parentActivityId)
      : undefined;
    if (!isInside(reservation, parent))
      entries.push({
        item: { kind: "reservation", reservation },
        id: reservation.id,
        ...clipToDay(date, reservation.startsAt, reservation.endsAt),
      });
  }
  return positionIntervals(entries);
}
