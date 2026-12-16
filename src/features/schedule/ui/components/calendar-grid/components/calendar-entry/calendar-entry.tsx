import { TrainingBriefMarker } from "@/features/training/ui/components/training-brief-marker/training-brief-marker";
import { TrainingCalendarEvent } from "@/features/training/ui/components/training-calendar-event/training-calendar-event";
import { isBriefTrainingActivity } from "@/features/training/ui/training-calendar";
import { isTimed } from "../../../../schedule-intent";
import type { SchedulePreview } from "../../../../schedule-preview";
import { ScheduleActivityCard } from "../../../schedule-activity-card/schedule-activity-card";
import { SchedulePreviewCard } from "../../../schedule-preview-card/schedule-preview-card";
import { SchedulePreviewItem } from "../../../schedule-preview-item/schedule-preview-item";
import { ScheduleReservationCard } from "../../../schedule-reservation-card/schedule-reservation-card";
import type { CalendarTraining } from "../../calendar-grid.types";
import type { VisibleDay } from "../../../calendar-range/calendar-range.types";
import type { DaySlot } from "../calendar-day-column/calendar-day-column.types";

/** Entries shorter than this hide secondary data. */
const compactMinutes = 40;

/** Card of a slot, by the kind of its entry. */
export function CalendarEntry({
  slot: { entry, role },
  day,
  preview,
  ...training
}: CalendarTraining & {
  slot: DaySlot;
  day: VisibleDay;
  preview: SchedulePreview | null;
}) {
  const { item, start, end } = entry;
  const date = day.civilDate;
  if (item.kind === "training")
    return isBriefTrainingActivity(item.activity) ? (
      <TrainingBriefMarker type={item.activity.type} />
    ) : (
      <TrainingCalendarEvent
        {...training}
        activity={item.activity}
        civilDate={date}
        compact={end - start < compactMinutes}
      />
    );
  if (item.kind === "reservation")
    return role === "preview" ? (
      <SchedulePreviewItem item={item.reservation} showTime />
    ) : (
      <ScheduleReservationCard reservation={item.reservation} date={date} />
    );
  if (role === "preview" && preview && isTimed(item.activity))
    return <SchedulePreviewCard activity={item.activity} preview={preview} date={date} />;
  return <ScheduleActivityCard activity={item.activity} date={date} preview={preview} />;
}
