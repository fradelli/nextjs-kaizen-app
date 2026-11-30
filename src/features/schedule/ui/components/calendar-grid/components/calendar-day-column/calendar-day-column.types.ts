import type { CalendarClock } from "../../hooks/use-calendar-clock";
import type { CalendarGridEntry } from "../../calendar-grid.entries";
import type { CalendarTraining } from "../../calendar-grid.types";
import type { VisibleDay } from "../../../calendar-range/calendar-range.types";

export type DayColumnProps = CalendarTraining & {
  item: VisibleDay;
  selected: boolean;
  clock: CalendarClock;
  label: string;
};

export type DaySlot = {
  key: string;
  role: "saved" | "preview" | "carried";
  entry: CalendarGridEntry;
  /** Place before the preview, which the gesture uses to find the block under the pointer. */
  saved?: CalendarGridEntry;
};
