import type { TrainingDayDto } from "../../../../training/application/training-dto";
import type { TrainingDayFormActions } from "../../../../training/ui/training-action.types";
import type { VisibleDay } from "../calendar-range/calendar-range.types";

/** What the workouts of the calendar need to open and change. */
export type CalendarTraining = Readonly<{
  actions: TrainingDayFormActions;
  loadTrainingDay: (date: string) => Promise<TrainingDayDto | null>;
  onTrainingChanged: (dates: string[]) => void;
}>;
export type CalendarGridProps = CalendarTraining &
  Readonly<{
    days: readonly VisibleDay[];
    selectedDate: string;
    view: "day" | "week";
  }>;
