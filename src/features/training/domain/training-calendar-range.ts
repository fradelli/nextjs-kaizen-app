import type { CivilDate } from "./training-day.types";
import { toCivilDateDatabaseValue, toCivilDateString } from "./training-day.rules";

export type CalendarView = "day" | "week";

export const daysPerWeek = 7;
export const maxCalendarDays = 14;

export function shiftCivilDate(civilDate: CivilDate, days: number): CivilDate {
  const date = toCivilDateDatabaseValue(civilDate);
  date.setUTCDate(date.getUTCDate() + days);
  return toCivilDateString(date);
}

/** Weeks start on Sunday. */
export function civilWeekStart(civilDate: CivilDate): CivilDate {
  return shiftCivilDate(civilDate, -toCivilDateDatabaseValue(civilDate).getUTCDay());
}

export function civilDates(start: CivilDate, count: number): CivilDate[] {
  return Array.from({ length: count }, (_, offset) => shiftCivilDate(start, offset));
}

/** Days that a URL asks for, or the fallback when it does not ask for a valid number. */
export function parseCalendarDays(raw: string | null | undefined, fallback: number): number {
  const days = Number(raw ?? fallback);
  return Number.isInteger(days) && days >= 1 && days <= maxCalendarDays ? days : fallback;
}

export function parseCalendarView(raw: string | null | undefined): CalendarView {
  return raw === "day" ? "day" : "week";
}
