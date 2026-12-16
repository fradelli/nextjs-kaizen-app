import { describe, expect, it } from "vitest";
import type { ScheduleRange } from "../application/schedule-range";
import {
  activityFixture,
  monday,
  mondayMinute as origin,
  reservationFixture,
  todoFixture,
  tuesday,
} from "../../../../tests/support/schedule-fixtures";
import { scheduleGridEntries } from "./components/calendar-grid/calendar-grid.entries";
import type { ScheduleIntent } from "./schedule-intent";
import { previewActivityId, previewSchedule, previewsDay } from "./schedule-preview";

const activity = (id: string, start: string, end: string) =>
  activityFixture({
    id,
    title: id,
    colorKey: "blue",
    startsAt: `${monday}T${start}:00.000Z`,
    endsAt: `${monday}T${end}:00.000Z`,
  });
// 09:00-12:00 and 14:00-15:00 in Sao Paulo.
const work = activity("work", "12:00", "15:00");
const reading = activity("reading", "17:00", "18:00");
const range: ScheduleRange = { activities: [work, reading], reservations: [] };
const todo = todoFixture();
const lanes = (schedule: ScheduleRange, date = monday) =>
  scheduleGridEntries(date, [], schedule).map(({ id, lane, laneCount, start, end }) => ({
    id,
    lane,
    laneCount,
    start,
    end,
  }));

describe("gesture preview", () => {
  it("places a moved activity beside another one, exactly as it is laid out after saving", () => {
    const intent: ScheduleIntent = {
      kind: "move",
      activity: reading,
      start: origin + 600,
      end: origin + 660,
    };
    const preview = previewSchedule(monday, range, intent, "")!;
    expect(lanes(preview.schedule)).toEqual([
      { id: "work", lane: 0, laneCount: 2, start: 540, end: 720 },
      { id: "reading", lane: 1, laneCount: 2, start: 600, end: 660 },
    ]);
    const saved = {
      ...range,
      activities: [work, activity("reading", "13:00", "14:00")],
    };
    expect(lanes(preview.schedule)).toEqual(lanes(saved));
  });

  it("puts an activity inside a block, and takes it out beside the block", () => {
    const inside = previewSchedule(
      monday,
      range,
      { kind: "move", activity: reading, parent: work, start: origin + 600, end: origin + 660 },
      "",
    )!;
    expect(inside).toMatchObject({
      mode: "inside",
      activityId: "work",
      carriedId: "reading",
      item: { title: "reading" },
    });
    expect(lanes(inside.schedule)).toEqual([
      { id: "work", lane: 0, laneCount: 1, start: 540, end: 720 },
    ]);
    const linked = {
      ...activity("reading", "13:00", "14:00"),
      parentActivityId: "work",
    };
    const outside = previewSchedule(
      monday,
      { activities: [work, linked], reservations: [] },
      { kind: "move", activity: linked, start: origin + 600, end: origin + 660 },
      "",
    )!;
    expect(outside).toMatchObject({ mode: "card", carriedId: "reading" });
    expect(lanes(outside.schedule).map((entry) => entry.laneCount)).toEqual([2, 2]);
  });

  it("keeps a resized activity inside its block only while it fits", () => {
    const linked = { ...activity("reading", "13:00", "14:00"), parentActivityId: "work" };
    const resize = (end: number) =>
      previewSchedule(
        monday,
        { activities: [work, linked], reservations: [] },
        { kind: "resize", activity: linked, start: origin + 600, end: origin + end },
        "",
      );
    expect(resize(690)).toMatchObject({ mode: "inside", activityId: "work" });
    expect(resize(780)).toMatchObject({ mode: "card", activityId: "reading" });
  });

  it("removes the activity from the day it leaves and adds it to the destination", () => {
    const intent: ScheduleIntent = {
      kind: "move",
      activity: reading,
      start: origin + 1440 + 600,
      end: origin + 1440 + 660,
    };
    expect(lanes(previewSchedule(monday, range, intent, "")!.schedule)).toEqual([
      { id: "work", lane: 0, laneCount: 1, start: 540, end: 720 },
    ]);
    expect(lanes(previewSchedule(tuesday, undefined, intent, "")!.schedule, tuesday)).toEqual([
      { id: "reading", lane: 0, laneCount: 1, start: 600, end: 660 },
    ]);
    expect(previewsDay(intent, "2026-12-02")).toBe(false);
    expect(previewSchedule("2026-12-02", undefined, intent, "")).toBeNull();
  });

  it("puts a task inside its block without moving other activities", () => {
    const preview = previewSchedule(
      monday,
      range,
      {
        kind: "reserve",
        todo,
        newBlockTitle: "List",
        parent: work,
        start: origin + 600,
        end: origin + 630,
      },
      "",
    )!;
    expect(preview).toMatchObject({
      mode: "inside",
      activityId: "work",
      item: { title: "Review", colorKey: "blue", completed: false },
    });
    expect(lanes(preview.schedule)).toEqual(lanes(range));
  });

  it("shows a new block for a task in a free time, beside what overlaps it", () => {
    const preview = previewSchedule(
      monday,
      range,
      { kind: "reserve", todo, newBlockTitle: "List", start: origin + 525, end: origin + 555 },
      "",
    )!;
    expect(preview).toMatchObject({ mode: "card", item: { title: "Review" } });
    expect(preview.schedule.activities.at(-1)).toMatchObject({
      id: previewActivityId,
      title: "List",
    });
    expect(lanes(preview.schedule).map((entry) => entry.laneCount)).toEqual([2, 2, 1]);
  });

  it("resizes in place, creates with a title, and ignores errors and groups", () => {
    expect(
      previewSchedule(
        monday,
        range,
        { kind: "resize", activity: work, start: origin + 540, end: origin + 780 },
        "",
      ),
    ).toMatchObject({ mode: "resize", activityId: "work" });
    expect(
      previewSchedule(
        monday,
        range,
        { kind: "create", start: origin + 60, end: origin + 120 },
        "New",
      )!.schedule.activities.at(-1)!.title,
    ).toBe("New");
    expect(
      previewSchedule(
        monday,
        range,
        { kind: "create", start: origin, end: origin, error: "invalid" },
        "",
      ),
    ).toBeNull();
    expect(previewSchedule(monday, range, { kind: "group", todo, listId: "other" }, "")).toBeNull();
  });

  it("draws one task in its new block, or on its own, and hides it where it was", () => {
    const task = reservationFixture({ parentActivityId: "work" });
    const withTask = { ...range, reservations: [task] };
    const inside = previewSchedule(
      monday,
      withTask,
      {
        kind: "reservation",
        reservation: task,
        parent: work,
        start: origin + 645,
        end: origin + 690,
      },
      "",
    )!;
    expect(inside).toMatchObject({
      mode: "inside",
      activityId: "work",
      carriedId: "reservation",
      item: { id: "reservation", completed: false, endsAt: "2026-11-30T14:30:00.000Z" },
    });
    expect(lanes(inside.schedule)).toEqual(lanes(range));
    const intent: ScheduleIntent = {
      kind: "reservation",
      reservation: task,
      start: origin + 1440 + 600,
      end: origin + 1440 + 630,
    };
    const leaving = previewSchedule(monday, withTask, intent, "")!;
    expect(leaving).toMatchObject({ mode: "card", carriedId: "reservation" });
    expect(leaving.schedule.reservations).toEqual([]);
    const arriving = previewSchedule(tuesday, undefined, intent, "")!;
    expect(lanes(arriving.schedule, tuesday)).toEqual([
      { id: "reservation", lane: 0, laneCount: 1, start: 600, end: 630 },
    ]);
  });
});
