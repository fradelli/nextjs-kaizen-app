import type { TrainingDayDateResolution } from "../../../../../application/resolve-training-day-date.types";
import type { CalendarView } from "../../../../../domain/training-calendar-range";

export type TrainingDateNavigationProps = Readonly<{
  dateResolution: TrainingDayDateResolution;
  /** Without them, the page navigates to the new URL. */
  onCountChange?: (count: number) => void;
  onNavigate?: (href: string) => void;
  view?: CalendarView;
}>;
