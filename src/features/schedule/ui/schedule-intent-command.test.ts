import { expect, it } from "vitest";
import {
  activityFixture,
  mondayMinute as monday,
  reservationFixture,
  todoFixture,
} from "../../../../tests/support/schedule-fixtures";
import { intentCommand } from "./schedule-intent-command";

const block = activityFixture();
const todo = todoFixture();
const target = { activityId: "block", expectedRevision: 4 };

it("moves an activity with linked items by the chosen policy", () => {
  const activity = activityFixture({ linkedCount: 1 });
  const interval = { start: monday + 600, end: monday + 780 };
  expect(intentCommand({ kind: "move", activity, ...interval }, "shift")).toEqual({
    kind: "move_activity",
    ...target,
    startsAt: "2026-11-30T13:00:00.000Z",
    policy: "shift",
  });
});

it("places an activity with no items, and sends its end only when the duration changes", () => {
  const outer = activityFixture({ id: "outer", revision: 9 });
  const place = (end: number, parent?: typeof outer) =>
    intentCommand({
      kind: "move",
      activity: block,
      parent,
      start: monday + 540,
      end: monday + end,
    });
  expect(place(720, outer)).toEqual({
    kind: "place_activity",
    ...target,
    startsAt: "2026-11-30T12:00:00.000Z",
    parent: { activityId: "outer", expectedRevision: 9 },
  });
  expect(place(735)).toEqual({
    kind: "place_activity",
    ...target,
    startsAt: "2026-11-30T12:00:00.000Z",
    endsAt: "2026-11-30T15:15:00.000Z",
    parent: null,
  });
});

it("resizes either edge", () => {
  expect(
    intentCommand({ kind: "resize", activity: block, start: monday + 480, end: monday + 720 }),
  ).toEqual({
    kind: "resize_activity",
    ...target,
    startsAt: "2026-11-30T11:00:00.000Z",
    endsAt: "2026-11-30T15:00:00.000Z",
  });
});

it("schedules a task in a block or in a new one, and changes its list, by identity", () => {
  const reserve = (parent?: typeof block) =>
    intentCommand({
      kind: "reserve",
      todo,
      parent,
      newBlockTitle: "List",
      start: monday + 540,
      end: monday + 570,
    });
  const task = { todoId: "task", expectedRevision: 7 };
  expect(reserve(block)).toEqual({
    kind: "reserve",
    ...task,
    startsAt: "2026-11-30T12:00:00.000Z",
    parentActivityId: "block",
    expectedParentRevision: 4,
  });
  expect(reserve()).toEqual({
    kind: "reserve_new",
    ...task,
    startsAt: "2026-11-30T12:00:00.000Z",
  });
  expect(intentCommand({ kind: "group", todo, listId: "other" })).toEqual({
    kind: "change_list",
    ...task,
    listId: "other",
  });
});

it("places one reservation by identity, in a block or on its own", () => {
  const reservation = reservationFixture({ revision: 3 });
  const place = (parent?: typeof block) =>
    intentCommand({
      kind: "reservation",
      reservation,
      parent,
      start: monday + 660,
      end: monday + 705,
    });
  const placed = {
    kind: "place_reservation",
    reservationId: "reservation",
    expectedRevision: 3,
    startsAt: "2026-11-30T14:00:00.000Z",
    endsAt: "2026-11-30T14:45:00.000Z",
  };
  expect(place(block)).toEqual({ ...placed, parent: { activityId: "block", expectedRevision: 4 } });
  expect(place()).toEqual({ ...placed, parent: null });
});
