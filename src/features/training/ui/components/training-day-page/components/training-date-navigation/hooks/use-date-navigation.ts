import { useRouter, useSearchParams } from "next/navigation";
import {
  civilWeekStart,
  daysPerWeek,
  parseCalendarDays,
  shiftCivilDate,
} from "../../../../../../domain/training-calendar-range";
import type { CivilDate } from "../../../../../../domain/training-day.types";
import type { TrainingDateNavigationProps } from "../training-date-navigation.types";
import { createTrainingDateHref } from "../training-date-navigation.utils";
import { useCalendarShortcuts } from "./use-calendar-shortcuts";

/** Where each control of the calendar toolbar goes. */
export function useDateNavigation({
  dateResolution,
  onCountChange,
  onNavigate,
  view = "week",
}: TrainingDateNavigationProps) {
  const router = useRouter();
  const params = useSearchParams();
  const { todayDate } = dateResolution;
  const civilDate = dateResolution.status === "valid" ? dateResolution.civilDate : todayDate;
  const requestedCount = parseCalendarDays(params.get("days"), daysPerWeek);
  const count = view === "day" ? 1 : requestedCount;
  // A week with no chosen number of days starts on Sunday.
  const aligned = count === daysPerWeek && !params.has("days");
  const rangeStart = aligned ? civilWeekStart(civilDate) : civilDate;

  function hrefFor(date: CivilDate) {
    const days = view === "week" && count === 1 ? daysPerWeek : count;
    const href = createTrainingDateHref(date, view);
    return days === daysPerWeek && !params.has("days") ? href : `${href}&days=${days}`;
  }
  function navigate(href: string) {
    if (onNavigate) onNavigate(href);
    else router.push(href);
  }
  function changeCount(days: number) {
    if (onCountChange) return onCountChange(days);
    const next = new URLSearchParams(params.toString());
    next.set("days", String(days));
    next.set("view", days === 1 ? "day" : "week");
    next.set("date", civilDate);
    router.push(`/workout?${next}`);
  }
  useCalendarShortcuts({ goToToday: () => navigate(hrefFor(todayDate)), changeCount });
  return {
    count,
    changeCount,
    navigate,
    todayHref: hrefFor(todayDate),
    previousDayHref: hrefFor(shiftCivilDate(civilDate, -1)),
    nextDayHref: hrefFor(shiftCivilDate(civilDate, 1)),
    previousRangeHref: hrefFor(shiftCivilDate(rangeStart, -count)),
    nextRangeHref: hrefFor(shiftCivilDate(rangeStart, count)),
  };
}
