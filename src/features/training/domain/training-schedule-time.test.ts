import { describe, expect, it } from "vitest";

import { readTrainingClock } from "./training-edit-window";
import {
  formatPlannedClock,
  planTrainingStartToday,
  planWarmupBefore,
  roundToNearestQuarterHour,
} from "./training-schedule-time";

const at = (clock: string) => {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours! * 60 + minutes!;
};

describe("roundToNearestQuarterHour", () => {
  it("rounds down up to 7 minutes past a quarter and up from 8 minutes", () => {
    expect(formatPlannedClock(roundToNearestQuarterHour(at("10:07")))).toBe("10:00");
    expect(formatPlannedClock(roundToNearestQuarterHour(at("10:08")))).toBe("10:15");
    expect(formatPlannedClock(roundToNearestQuarterHour(at("10:00")))).toBe("10:00");
    expect(formatPlannedClock(roundToNearestQuarterHour(at("10:52")))).toBe("10:45");
    expect(formatPlannedClock(roundToNearestQuarterHour(at("10:53")))).toBe("11:00");
  });
});

describe("planWarmupBefore", () => {
  it("ends when the activity starts", () => {
    expect(planWarmupBefore(at("18:00"), 10)).toEqual({
      plannedStartMinute: at("17:50"),
      plannedEndMinute: at("18:00"),
    });
  });

  it("stays on the civil date of the activity", () => {
    expect(planWarmupBefore(at("00:05"), 10)).toEqual({
      plannedStartMinute: 0,
      plannedEndMinute: 5,
    });
    expect(planWarmupBefore(at("00:00"), 10)).toBeNull();
  });
});

describe("planTrainingStartToday", () => {
  it("starts at the nearest quarter hour and lasts the duration rounded up", () => {
    expect(planTrainingStartToday(at("10:08"), 40)).toEqual({
      plannedStartMinute: at("10:15"),
      plannedEndMinute: at("11:00"),
    });
    expect(planTrainingStartToday(at("10:07"), 30)).toEqual({
      plannedStartMinute: at("10:00"),
      plannedEndMinute: at("10:30"),
    });
  });

  it("keeps a start near midnight on the same date and on the grid", () => {
    const clock = readTrainingClock(new Date("2026-12-05T02:53:00.000Z"));
    expect(clock).toEqual({ civilDate: "2026-12-04", minute: at("23:53") });
    expect(planTrainingStartToday(clock.minute, 40)).toEqual({
      plannedStartMinute: at("23:30"),
      plannedEndMinute: at("23:45"),
    });
    expect(planTrainingStartToday(at("23:20"), 60)).toEqual({
      plannedStartMinute: at("23:15"),
      plannedEndMinute: at("23:45"),
    });
  });

  it("gives a workout without duration one quarter hour", () => {
    expect(planTrainingStartToday(at("08:00"), 0)).toEqual({
      plannedStartMinute: at("08:00"),
      plannedEndMinute: at("08:15"),
    });
  });
});
