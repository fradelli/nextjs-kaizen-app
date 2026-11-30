import { describe, expect, it } from "vitest";
import {
  civilDates,
  civilWeekStart,
  parseCalendarDays,
  parseCalendarView,
} from "./training-calendar-range";
import { parseCivilDate } from "./training-day.rules";

const monday = parseCivilDate("2026-11-30");

describe("dates of the calendar", () => {
  it("lists consecutive dates across months and starts weeks on Sunday", () => {
    expect(civilDates(monday, 3)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(civilWeekStart(monday)).toBe("2026-11-29");
    expect(civilWeekStart(parseCivilDate("2026-11-29"))).toBe("2026-11-29");
  });

  it.each([
    ["3", 3],
    ["14", 14],
    ["15", 7],
    ["0", 7],
    ["2.5", 7],
    ["x", 7],
    [null, 7],
    [undefined, 7],
  ])("reads %s days from the URL as %s", (raw, days) => {
    expect(parseCalendarDays(raw, 7)).toBe(days);
  });

  it("falls back to the week view", () => {
    expect(["day", "week", "month", null].map(parseCalendarView)).toEqual([
      "day",
      "week",
      "week",
      "week",
    ]);
  });
});
