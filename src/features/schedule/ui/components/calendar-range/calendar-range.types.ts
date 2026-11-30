import type { TrainingCalendarDayDto } from "@/features/training/application/training-calendar-dto";
import type { TrainingDayDto } from "@/features/training/application/training-dto";
import type { TrainingDayDateResolution } from "@/features/training/application/resolve-training-day-date.types";
import type { CivilDate } from "@/features/training/domain/training-day.types";
import type { TrainingDayFormActions } from "@/features/training/ui/training-action.types";
import type { ScheduleCommand, ScheduleResult } from "../../../application/schedule-command";
import type { ScheduleRange } from "../../../application/schedule-range";
import type {
  ScheduleEntitySource,
  ScheduleLoaders,
} from "../schedule-workspace/schedule-workspace.types";

export type CalendarDay = (TrainingDayDto | TrainingCalendarDayDto) & { schedule?: ScheduleRange };
/** A date on screen, also before its data arrives. */
export type VisibleDay =
  | CalendarDay
  | {
      state: "loading";
      civilDate: CivilDate;
      activities: readonly [];
      plannedRestReason?: undefined;
      schedule?: undefined;
    };
export type CalendarRangeProps = ScheduleEntitySource &
  ScheduleLoaders & {
    initialDays: readonly CalendarDay[];
    resolution: Extract<TrainingDayDateResolution, { status: "valid" }>;
    actions: TrainingDayFormActions;
    loadTrainingDay: (date: string) => Promise<TrainingDayDto | null>;
    mutate: (command: ScheduleCommand, cachedDates: string[]) => Promise<ScheduleResult>;
  };
