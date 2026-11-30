import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import type { TrainingDayDateResolution } from "@/features/training/application/resolve-training-day-date.types";
import {
  civilDates,
  civilWeekStart,
  daysPerWeek,
  parseCalendarDays,
  shiftCivilDate,
  type CalendarView,
} from "@/features/training/domain/training-calendar-range";
import { resolveTrainingDayDate } from "@/features/training/application/resolve-training-day-date";

type ValidDate = Extract<TrainingDayDateResolution, { status: "valid" }>;

/** Dates on screen. The URL drives them, so that moving in the calendar does not reload the page. */
export function useCalendarView(resolution: ValidDate, initialCount: number) {
  const params = useSearchParams();
  const count =
    params.get("view") === "day" ? 1 : parseCalendarDays(params.get("days"), initialCount);
  const requested = resolveTrainingDayDate({ rawDate: params.get("date") ?? "" });
  const selectedDate = requested.status === "valid" ? requested.civilDate : resolution.civilDate;
  const start =
    count === daysPerWeek && !params.has("days") ? civilWeekStart(selectedDate) : selectedDate;
  const dates = useMemo(() => civilDates(start, count), [start, count]);
  const view: CalendarView = count === 1 ? "day" : "week";
  return {
    dates,
    selectedDate,
    view,
    resolution: {
      ...resolution,
      civilDate: selectedDate,
      previousDate: shiftCivilDate(selectedDate, -1),
      nextDate: shiftCivilDate(selectedDate, 1),
      isToday: selectedDate === resolution.todayDate,
    },
    changeCount(next: number) {
      const url = new URL(window.location.href);
      url.searchParams.set("date", start);
      url.searchParams.set("view", next === 1 ? "day" : "week");
      url.searchParams.set("days", String(next));
      window.history.replaceState(null, "", url);
    },
  };
}
