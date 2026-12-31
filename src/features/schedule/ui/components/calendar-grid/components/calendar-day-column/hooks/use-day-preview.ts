import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import {
  previewSchedule,
  previewsDay,
  type SchedulePreview,
} from "../../../../../schedule-preview";
import type { SchedulePreviewStore } from "../../../../../schedule-preview-store";
import { scheduleGridEntries, type CalendarGridEntry } from "../../../calendar-grid.entries";
import type { VisibleDay } from "../../../../calendar-range/calendar-range.types";
import type { DaySlot } from "../calendar-day-column.types";

const neverChanges = () => () => {};

/** Slots of a day with the current gesture applied. */
export function useDayPreview(day: VisibleDay, store: SchedulePreviewStore | undefined) {
  const t = useTranslations("schedule");
  // Days that the gesture does not touch keep the same snapshot and do not render again.
  const intent = useSyncExternalStore(
    store?.subscribe ?? neverChanges,
    () => {
      const current = store?.get() ?? null;
      return previewsDay(current, day.civilDate) ? current : null;
    },
    () => null,
  );
  const preview =
    intent && previewSchedule(day.civilDate, day.schedule, intent, t("activityTitle"));
  const saved = scheduleGridEntries(day.civilDate, day.activities, day.schedule);
  const entries = preview
    ? scheduleGridEntries(day.civilDate, day.activities, preview.schedule)
    : saved;
  return { intent, preview, slots: daySlots(entries, saved, preview) };
}

/**
 * What the day draws. A carried activity stays mounted for the drag, as the outline of the place it
 * leaves, while the preview card shows the new one.
 */
function daySlots(
  entries: readonly CalendarGridEntry[],
  saved: readonly CalendarGridEntry[],
  preview: SchedulePreview | null,
): DaySlot[] {
  const savedById = new Map(saved.map((entry) => [entry.id, entry]));
  const slots = entries.map((entry): DaySlot => {
    const isPreview = preview?.mode === "card" && preview.activityId === entry.id;
    return isPreview
      ? { key: `${entry.id}:preview`, role: "preview", entry }
      : { key: entry.id, role: "saved", entry, saved: savedById.get(entry.id) };
  });
  const carried = savedById.get(preview?.carriedId ?? "");
  return carried
    ? [...slots, { key: carried.id, role: "carried", entry: carried, saved: carried }]
    : slots;
}
