import { describe, expect, it } from "vitest";
import {
  activityFixture,
  mondayMinute as monday,
  reservationFixture,
  todoFixture,
} from "../../../../tests/support/schedule-fixtures";
import {
  canEnter,
  isTimed,
  isUnchanged,
  needsLinkedDecision,
  validateIntent,
  type MoveIntent,
} from "./schedule-intent";

const block = activityFixture({ linkedCount: 1 });
const daily = activityFixture({ id: "daily", endsAt: "2026-11-30T12:30:00.000Z" });
const todo = todoFixture();

describe("validation", () => {
  it("rejects intervals that are empty, not a number, or out of the 15-minute step", () => {
    const error = (start: number, end: number) =>
      validateIntent({ kind: "create", start, end }, { activities: [], reservations: [] }).error;
    expect(error(monday, monday + 15)).toBeUndefined();
    expect(error(monday, monday)).toBe("invalid");
    expect(error(monday + 10, monday + 25)).toBe("invalid");
    expect(error(NaN, monday)).toBe("invalid");
  });

  it("refuses an activity that does not fit in its block or overlaps an item of it", () => {
    const other = activityFixture({
      id: "other",
      parentActivityId: block.id,
      startsAt: "2026-11-30T13:00:00.000Z",
      endsAt: "2026-11-30T13:30:00.000Z",
    });
    const place = (start: number, parent?: typeof block) =>
      validateIntent(
        { kind: "move", activity: daily, parent, start: monday + start, end: monday + start + 30 },
        { activities: [block, other], reservations: [] },
      ).error;
    expect(place(540, block)).toBeUndefined();
    expect(place(600, block)).toBe("occupied");
    expect(place(525, block)).toBe("invalid");
    expect(place(600)).toBeUndefined();
  });

  it("refuses a resize that cuts an item, at either edge", () => {
    const resize = (start: number, end: number) =>
      validateIntent(
        { kind: "resize", activity: block, start: monday + start, end: monday + end },
        {
          activities: [block],
          reservations: [
            reservationFixture({
              startsAt: "2026-11-30T12:00:00.000Z",
              endsAt: "2026-11-30T12:30:00.000Z",
            }),
          ],
        },
      ).error;
    expect(resize(480, 720)).toBeUndefined();
    expect(resize(555, 720)).toBe("invalid");
    expect(resize(540, 555)).toBe("invalid");
  });

  it("refuses to resize a linked activity over another item, but not beyond its block", () => {
    const linked = { ...daily, parentActivityId: block.id };
    const resize = (end: number) =>
      validateIntent(
        { kind: "resize", activity: linked, start: monday + 540, end: monday + end },
        { activities: [block, linked], reservations: [reservationFixture()] },
      ).error;
    expect(resize(600)).toBeUndefined();
    expect(resize(615)).toBe("occupied");
    expect(resize(780)).toBeUndefined();
  });

  it("gives a task the free time of its block", () => {
    const reserve = (start: number) =>
      validateIntent(
        {
          kind: "reserve",
          todo,
          parent: block,
          newBlockTitle: "",
          start: monday + start,
          end: monday + start + 30,
        },
        { activities: [block], reservations: [reservationFixture()] },
      );
    expect(reserve(705)).toMatchObject({ end: monday + 720, error: undefined });
    expect(reserve(585)).toMatchObject({ end: monday + 600, error: undefined });
    expect(reserve(600).error).toBe("occupied");
    expect(reserve(720).error).toBe("invalid");
  });
});

describe("links", () => {
  it("has one level, for activities that fit and have no items", () => {
    expect(canEnter(daily, block)).toBe(true);
    expect(canEnter({ ...daily, linkedCount: 1 }, block)).toBe(false);
    expect(canEnter(daily, { ...block, parentActivityId: "x" })).toBe(false);
    expect(canEnter({ ...daily, endsAt: "2026-11-30T16:00:00.000Z" }, block)).toBe(false);
    expect(canEnter(daily, daily)).toBe(false);
    expect(isTimed({ ...daily, endsAt: null })).toBe(false);
  });

  it("asks for a decision only when a moved activity has linked items", () => {
    const interval = { start: monday, end: monday + 60 };
    expect(needsLinkedDecision({ kind: "move", activity: block, ...interval })).toBe(true);
    expect(needsLinkedDecision({ kind: "move", activity: daily, ...interval })).toBe(false);
    expect(needsLinkedDecision({ kind: "resize", activity: block, ...interval })).toBe(false);
    expect(needsLinkedDecision({ kind: "group", todo, listId: "other" })).toBe(false);
  });
});

describe("changes", () => {
  it("ignores the same place, and treats a change of link as a change", () => {
    const interval = { start: monday + 540, end: monday + 720 };
    const linked = activityFixture({ parentActivityId: "outer" });
    const move = (parent?: typeof block): MoveIntent => ({
      kind: "move",
      activity: linked,
      parent,
      ...interval,
    });
    expect(isUnchanged(move(activityFixture({ id: "outer" })))).toBe(true);
    expect(isUnchanged(move())).toBe(false);
    expect(isUnchanged({ kind: "resize", activity: linked, ...interval })).toBe(true);
    expect(isUnchanged({ kind: "group", todo, listId: "list" })).toBe(true);
    expect(isUnchanged({ kind: "group", todo, listId: "other" })).toBe(false);
    expect(isUnchanged({ kind: "create", ...interval })).toBe(false);
  });
});
