import type { ReactNode } from "react";

import type { CalendarView } from "../../../domain/training-calendar-range";
import type { TrainingDayDateResolution } from "../../../application/resolve-training-day-date.types";

export type TrainingDayPageProps = Readonly<{
  dateResolution: TrainingDayDateResolution;
  onCountChange?: (count: number) => void;
  onNavigate?: (href: string) => void;
  view?: CalendarView;
  children: ReactNode;
  controls?: ReactNode;
}>;
