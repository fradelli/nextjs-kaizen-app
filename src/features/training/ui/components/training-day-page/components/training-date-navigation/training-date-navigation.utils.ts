import type { CalendarView } from "../../../../../domain/training-calendar-range";
import type { CivilDate } from "../../../../../domain/training-day.types";

export function createTrainingDateHref(civilDate: CivilDate, view?: CalendarView): string {
  return `/workout?date=${encodeURIComponent(civilDate)}${view ? `&view=${view}` : ""}`;
}
