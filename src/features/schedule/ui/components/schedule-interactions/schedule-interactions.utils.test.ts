import { describe, it, expect } from "vitest";
import {
  canEnter,
  createSchedulePreview,
  dayMinute,
  instantMinute,
  intentCommand,
  isUnchanged,
  needsLinkedDecision,
  validateIntent,
} from "./schedule-interactions.utils";
import type {
  ScheduleActivity,
  ScheduleTodo,
} from "../schedule-workspace/schedule-workspace.types";

const activity: ScheduleActivity = {
  id: "parent",
  title: "Work",
  revision: 4,
  startsAt: "2026-11-30T12:00:00Z",
  endsAt: "2026-11-30T15:00:00Z",
  scheduledDate: null,
  parentActivityId: null,
  tagId: null,
  colorKey: null,
  linkedCount: 1,
};
const todo: ScheduleTodo = {
  id: "task",
  listId: "list",
  title: "Review",
  revision: 7,
  estimatedMinutes: null,
  completedAt: null,
};
const origin = dayMinute("2026-11-30");
describe("persisted schedule intents", () => {
  it("preserves the grabbed revision and delegates movement to the atomic server command", () => {
    expect(
      intentCommand(
        { kind: "move", activity, start: origin + 1440 + 855, end: origin + 1440 + 1035 },
        "shift",
      ),
    ).toEqual({
      kind: "move_activity",
      activityId: "parent",
      expectedRevision: 4,
      startsAt: "2026-12-01T17:15:00.000Z",
      policy: "shift",
    });
  });
  it("links, unlinks, and refuses an activity that does not fit or overlaps an item", () => {
    const daily = {
      ...activity,
      id: "daily",
      linkedCount: 0,
      revision: 2,
      endsAt: "2026-11-30T12:30:00.000Z",
    };
    const place = (start: number, parent?: ScheduleActivity) =>
      validateIntent(
        { kind: "move", activity: daily, parent, start: origin + start, end: origin + start + 30 },
        {
          activities: [
            activity,
            {
              ...daily,
              id: "other",
              parentActivityId: "parent",
              startsAt: "2026-11-30T13:00:00.000Z",
              endsAt: "2026-11-30T13:30:00.000Z",
            },
          ],
          reservations: [],
        },
      );
    expect(intentCommand(place(540, activity), "keep")).toEqual({
      kind: "place_activity",
      activityId: "daily",
      expectedRevision: 2,
      startsAt: "2026-11-30T12:00:00.000Z",
      parent: { activityId: "parent", expectedRevision: 4 },
    });
    expect(intentCommand(place(540), "keep")).toMatchObject({
      kind: "place_activity",
      parent: null,
    });
    expect(place(600, activity).error).toBe("occupied");
    expect(place(525, activity).error).toBe("invalid");
    expect(place(600).error).toBeUndefined();
  });
  it("treats a change of link at the same time as a change", () => {
    const linked = { ...activity, linkedCount: 0, parentActivityId: "block" };
    const interval = { start: origin + 540, end: origin + 720 };
    const block = { ...activity, id: "block" };
    expect(isUnchanged({ kind: "move", activity: linked, parent: block, ...interval })).toBe(true);
    expect(isUnchanged({ kind: "move", activity: linked, ...interval })).toBe(false);
  });
  it("allows one level of links, for activities that fit and have no items", () => {
    const daily = { ...activity, id: "daily", linkedCount: 0, endsAt: "2026-11-30T12:30:00.000Z" };
    expect(canEnter(daily, activity)).toBe(true);
    expect(canEnter({ ...daily, linkedCount: 1 }, activity)).toBe(false);
    expect(canEnter(daily, { ...activity, parentActivityId: "x" })).toBe(false);
    expect(canEnter({ ...daily, endsAt: "2026-11-30T16:00:00.000Z" }, activity)).toBe(false);
    expect(canEnter(daily, daily)).toBe(false);
  });
  it("resizes either edge without moving the activity or its linked items", () => {
    expect(
      intentCommand({ kind: "resize", activity, start: origin + 480, end: origin + 720 }, "shift"),
    ).toEqual({
      kind: "resize_activity",
      activityId: "parent",
      expectedRevision: 4,
      startsAt: "2026-11-30T11:00:00.000Z",
      endsAt: "2026-11-30T15:00:00.000Z",
    });
  });
  it("rejects a start or an end that would cut a contained task", () => {
    const reservation = {
      id: "r",
      revision: 0,
      todoId: "task",
      todoRevision: 0,
      title: "Review",
      completed: false,
      startsAt: "2026-11-30T12:00:00.000Z",
      endsAt: "2026-11-30T12:30:00.000Z",
      parentActivityId: "parent",
      parentTitle: "Work",
      parentStartsAt: activity.startsAt,
      parentEndsAt: activity.endsAt,
      colorKey: null,
    };
    const resize = (start: number, end: number) =>
      validateIntent(
        { kind: "resize", activity, start: origin + start, end: origin + end },
        { activities: [activity], reservations: [reservation] },
      ).error;
    expect(resize(555, 720)).toBe("invalid");
    expect(resize(540, 555)).toBe("invalid");
    expect(resize(480, 720)).toBeUndefined();
    expect(resize(720, 720)).toBe("invalid");
  });
  it("caps reservations at the parent end and captures both revisions", () => {
    const intent = validateIntent(
      { kind: "reserve", todo, parent: activity, start: origin + 705, end: origin + 735 },
      { activities: [activity], reservations: [] },
    );
    expect(intent).toMatchObject({ end: origin + 720, error: undefined });
    expect(intentCommand(intent, "keep")).toMatchObject({
      kind: "reserve",
      todoId: "task",
      expectedRevision: 7,
      expectedParentRevision: 4,
    });
  });
  it("uses a new block without cloning the task and changes a list by task identity", () => {
    expect(
      intentCommand({ kind: "reserve", todo, start: origin + 540, end: origin + 570 }, "keep"),
    ).toMatchObject({ kind: "reserve_new", todoId: "task", expectedRevision: 7 });
    expect(
      intentCommand({ kind: "group", todo, listId: "other", start: 0, end: 15 }, "keep"),
    ).toEqual({ kind: "change_list", todoId: "task", expectedRevision: 7, listId: "other" });
  });
  it("rejects invalid times and ignores identical positions regardless of ISO serialization", () => {
    expect(
      validateIntent(
        { kind: "create", start: NaN, end: origin },
        { activities: [], reservations: [] },
      ).error,
    ).toBe("invalid");
    expect(
      isUnchanged({
        kind: "move",
        activity,
        start: instantMinute(activity.startsAt!),
        end: instantMinute(activity.endsAt!),
      }),
    ).toBe(true);
    expect(isUnchanged({ kind: "group", todo, listId: "list", start: 0, end: 15 })).toBe(true);
  });
  it("asks for a decision only when a moved activity has linked items", () => {
    const interval = { start: origin, end: origin + 60 };
    expect(needsLinkedDecision({ kind: "move", activity, ...interval })).toBe(true);
    expect(
      needsLinkedDecision({ kind: "move", activity: { ...activity, linkedCount: 0 }, ...interval }),
    ).toBe(false);
    expect(needsLinkedDecision({ kind: "resize", activity, ...interval })).toBe(false);
    expect(needsLinkedDecision({ kind: "reserve", todo, parent: activity, ...interval })).toBe(
      false,
    );
    expect(needsLinkedDecision({ kind: "group", todo, listId: "other", ...interval })).toBe(false);
  });
  it("publishes only changed previews and never owns persisted records", () => {
    const store = createSchedulePreview();
    let count = 0;
    store.subscribe(() => count++);
    store.set({ kind: "create", start: origin, end: origin + 15 });
    store.set({ kind: "create", start: origin, end: origin + 15 });
    store.set(null);
    expect(count).toBe(2);
    expect(store.get()).toBeNull();
  });
});
